import { BranchCatalog } from '../../shared/branch-catalog';
import { Component, inject, signal, computed, effect, OnInit, untracked } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DialogModule } from 'primeng/dialog';
import { TagModule } from 'primeng/tag';
import { SkeletonModule } from 'primeng/skeleton';
import { GamexidService, Product } from '../../core/gamexid-service';
import { OrdersService, BranchOrder, OrderLine } from '../../core/orders';
import { Workspace } from '../../core/workspace';
import { Icon } from '../../shared/icon';
import { Intake, Extraction } from '../../features/intake/intake';
@Component({
  selector: 'app-sucursales',
  standalone: true,
  imports: [BranchCatalog, FormsModule, DialogModule, TagModule, SkeletonModule, Icon, Intake],
  templateUrl: './sucursales.html',
  styleUrl: './sucursales.css',
})
export class Sucursales implements OnInit {
  private data = inject(GamexidService);
  private orders = inject(OrdersService);
  readonly workspace = inject(Workspace);
  readonly products = signal<Product[]>([]);
  readonly pedidos = signal<BranchOrder[]>([]);
  readonly draft = signal<BranchOrder | null>(null);
  readonly loading = signal(true);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly listError = signal('');
  readonly page = signal(1);
  readonly total = signal(0);
  search = '';
  statusFilter = '';
  scanCode = '';
  serialCode = '';
  readonly selectedLine = signal<number | null>(null);
  private loadVersion = 0;
  constructor() {
    effect(() => {
      const branch = this.workspace.branchId();
      untracked(() => {
        this.pedidos.set([]);
        this.total.set(0);
        if (this.draft()?.branchId !== branch) this.draft.set(null);
        this.selectedLine.set(null);
        this.error.set('');
        if (branch) void this.load(1, branch);
      });
    });
  }
  async load(page = 1, branch = this.workspace.branchId()) {
    const version = ++this.loadVersion;
    this.loading.set(true);
    this.listError.set('');
    try {
      const result = await this.orders.list(branch, page, this.search, this.statusFilter);
      if (version !== this.loadVersion) return;
      this.pedidos.set(result.items);
      this.page.set(result.page);
      this.total.set(result.total);
    } catch (e) {
      if (version === this.loadVersion) this.listError.set(this.orders.message(e));
    } finally {
      if (version === this.loadVersion) this.loading.set(false);
    }
  }
  readonly branches = computed(() => {
    const draftId = this.draft()?.id;
    const originalBranch = this.pedidos().find(p => p.id === draftId)?.branchId;
    return this.workspace.branches().filter(b =>
      b.code !== 'DEP-CENTRAL' && (b.isActive || b.id === originalBranch)
    );
  });

  readonly filtered = computed(() =>
    this.pedidos().filter((p) => p.branchId === this.workspace.branchId()),
  );
  ngOnInit() {
    this.data
      .getProductos()
      .subscribe({
        next: (p) => this.products.set(p),
        error: () => this.workspace.notify('No se pudo cargar el catálogo.', 'error'),
      });
  }

  private resetScanner() {
    this.error.set('');
    this.selectedLine.set(null);
    this.scanCode = '';
    this.serialCode = '';
  }

  nuevo() {
    this.resetScanner();
    this.draft.set({
      id: crypto.randomUUID(),
      reference: '',
      branchId: this.branches().some((b) => b.id === this.workspace.branchId())
        ? this.workspace.branchId()
        : 0,
      created: new Date().toISOString(),
      fileName: '',
      lines: [],
    });
  }
  editar(order: BranchOrder) {
    this.resetScanner();
    this.draft.set(structuredClone(order));
  }
  agregar() {
    this.draft.update((d) =>
      d ? { ...d, lines: [...d.lines, { ean: '', name: '', expected: null, received: 0 }] } : null,
    );
  }
  parsed(result: Extraction) {
    this.draft.update((d) => {
      if (!d) return null;
      const previousLines = d.pdf === result.file ? d.lines : [];
      const lines = result.source === 'preview'
        ? previousLines
        : result.lines.map(line => ({
            ean: line.ean,
            sku: line.sku,
            name: line.name,
            expected: line.expected,
            received: 0,
            unitPrice: line.unitPrice,
            total: line.total,
            currency: line.currency,
            suggestedEan: line.suggestedEan,
            suggestedQuantity: line.suggestedQuantity,
            warnings: line.warnings,
            catalogStatus: line.catalogStatus,
            catalogName: line.catalogName,
          }));
      const referencia = this.obtenerReferencia(d, result);
      return { ...d, ...referencia, pdf: result.file, fileName: result.file.name, lines };
    });
  }

  confirmarCodigo(line: OrderLine) {
    if (!line.suggestedEan || !line.suggestedQuantity) return;
    line.ean = line.suggestedEan;
    line.expected = line.suggestedQuantity;
    line.catalogStatus = 'exact';
    line.suggestedEan = null;
    line.suggestedQuantity = null;
    line.warnings = (line.warnings || []).filter(w => !w.startsWith('Cantidad') && !w.startsWith('El código'));
  }
  cambiarDestino() {
    this.draft.update(d => d ? { ...d, lines: d.lines.map(l => ({ ...l, catalogStatus: undefined, catalogName: null, suggestedEan: null, suggestedQuantity: null })) } : null);
  }

  private obtenerReferencia(
    pedido: BranchOrder,
    resultado: Extraction,
  ): Pick<BranchOrder, 'reference' | 'referenceSource'> {
    const detected = resultado.source === 'pdfpig' && resultado.reference?.trim();
    if (detected) return { reference: detected, referenceSource: 'pdf' };

    const manual = pedido.referenceSource === 'manual' || !pedido.referenceSource;
    const sameFile = pedido.pdf === resultado.file && resultado.source !== 'pdfpig';
    if (pedido.reference.trim() && (manual || sameFile)) {
      return {
        reference: pedido.reference,
        referenceSource: manual ? 'manual' : pedido.referenceSource,
      };
    }
    return { reference: '', referenceSource: 'missing' };
  }

  totales(pedido: BranchOrder) {
    let totalPesos = 0;
    let totalDolares = 0;
    for (const linea of pedido.lines) {
      const importe = linea.total ?? (linea.unitPrice ?? 0) * (linea.expected ?? 0);
      if (linea.currency === 'ARS') totalPesos += importe;
      if (linea.currency === 'USD') totalDolares += importe;
    }
    return {
      ars: this.formatearImporte(totalPesos),
      usd: this.formatearImporte(totalDolares),
    };
  }

  private formatearImporte(importe: number): string {
    return importe.toLocaleString('es-AR', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  }
  relacionar(line: OrderLine) {
    const p = this.products().find((p) => p.ean === line.ean.trim());
    if (p) {
      line.name = p.name;
      line.sku = p.sku;
    }
  }
  selectProduct() {
    const code = this.scanCode.trim().toUpperCase();
    const line = this.draft()?.lines.find((l) => l.ean === code || l.sku?.toUpperCase() === code);
    this.selectedLine.set(line?.id ?? null);
    this.error.set(line ? '' : 'Ese EAN/SKU no pertenece al pedido.');
  }
  async captureSerial(input: HTMLInputElement) {
    const order = this.draft();
    const id = this.selectedLine();
    if (!order?.status || !id || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      const saved = await this.orders.saveSerial(order.id, {
        orderItemId: id,
        serial: this.serialCode,
      });
      this.draft.set(saved);
      this.pedidos.update((all) => all.map((p) => (p.id === saved.id ? saved : p)));
      this.serialCode = '';
      this.workspace.notify('Serial y recepción guardados en Aiven.');
    } catch (e) {
      this.error.set(this.orders.message(e));
      this.workspace.notify(
        'No se confirmó la recepción. Conservamos el serial para reintentar.',
        'error',
      );
    } finally {
      this.busy.set(false);
      setTimeout(() => input.focus());
    }
  }
  faltantes(p: BranchOrder) {
    return p.lines.reduce((n, l) => n + Math.max(0, (l.expected || 0) - l.received), 0);
  }
  nombre(id: number) {
    return this.workspace.branches().find((b) => b.id === id)?.name || 'Sucursal archivada';
  }
  async guardar() {
    const d = this.draft();
    if (!d || this.busy()) return;
    this.busy.set(true);
    try {
      if (!this.branches().some((b) => b.id === d.branchId))
        throw new Error('Seleccioná una sucursal activa.');
      const saved = await this.orders.save(d);
      this.draft.set(saved);
      this.workspace.select(d.branchId);
      this.workspace.notify(
        'Pedido guardado en Aiven. Ya podés escanear sus productos y seriales.',
      );
      await this.load(1, d.branchId);
    } catch (e) {
      this.error.set(this.orders.message(e));
    } finally {
      this.busy.set(false);
    }
  }
  descargar() {
    const d = this.draft();
    if (!d?.pdf) return;
    const url = URL.createObjectURL(d.pdf);
    const link = document.createElement('a');
    link.href = url;
    link.download = d.fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
