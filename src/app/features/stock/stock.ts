import { Component, effect, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { Workspace } from '../../core/workspace';
import { BranchStock, GamexidService, InventoryMovement } from '../../core/gamexid-service';
import { InventoryStore } from '../../core/inventory-store';
import { Camera } from '../../shared/camera';

@Component({
  imports: [FormsModule, Camera],
  templateUrl: './stock.html',
  styleUrl: '../../shared/operations.css',
})
export class Stock {
  readonly workspace = inject(Workspace);
  private http = inject(HttpClient);
  private data = inject(GamexidService);
  private store = inject(InventoryStore);
  readonly actions = [
    ['sale', 'Venta'],
    ['send', 'Enviar a otra sede'],
    ['receive', 'Recibir traslado'],
    ['return', 'Devolución de cliente'],
    ['supplier', 'Devolución a proveedor'],
    ['adjust', 'Baja por ajuste'],
    ['restore', 'Reintegrar por ajuste'],
  ];
  action = 'sale';
  destination?: number;
  serial = '';
  reason = '';
  scanned = '';
  threshold = 2;
  page = 1;
  busy = false;
  loading = signal(false);
  history: InventoryMovement[] = [];
  stock: BranchStock[] = [];
  transit: string[] = [];
  report?: { missing: string[]; extra: string[] };
  private version = 0;
  private url = '/api/inventory/';
  error = (e: any) => {
    this.busy = false;
    this.workspace.notify(e.error?.mensaje || 'No se pudo completar la consulta.', 'error');
  };

  constructor() {
    effect(() => {
      const branch = this.workspace.branchId();
      this.report = undefined;
      this.scanned = this.reason = this.serial = '';
      this.history = [];
      this.transit = [];
      this.stock = [];
      if (branch) this.load(1);
    });
  }

  load(page: number) {
    const branchId = this.workspace.branchId();
    const version = ++this.version;
    this.loading.set(true);
    this.data.getStock(branchId, '', page).subscribe({
      next: (rows) => {
        if (version !== this.version) return;
        this.loading.set(false);
        if (!rows.length && page > 1) return this.workspace.notify('Última página.', 'info');
        this.page = page;
        this.stock = rows;
      },
      error: (e) => {
        if (version !== this.version) return;
        this.loading.set(false);
        this.error(e);
      },
    });
    this.http.get<string[]>(this.url + 'transit', { params: { branchId } }).subscribe({
      next: (rows) => {
        if (version === this.version) this.transit = rows;
      },
      error: this.error,
    });
  }

  apply() {
    if (this.busy) return;
    this.busy = true;
    const branchId = this.workspace.branchId();
    const { serial, action, reason, destination } = this;
    this.http
      .post(this.url + 'operations', { branchId, serial, action, reason, destination })
      .subscribe({
        next: () => {
          this.busy = false;
          this.workspace.notify('Movimiento registrado.');
          this.store.refresh();
          if (branchId !== this.workspace.branchId()) return;
          this.serial = this.reason = '';
          this.history = [];
          this.load(this.page);
        },
        error: this.error,
      });
  }

  lookup() {
    this.history = [];
    const serial = this.serial;
    this.http.get<InventoryMovement[]>(this.url + 'history', { params: { serial } }).subscribe({
      next: (rows) => {
        if (this.serial !== serial) return;
        this.history = rows;
        if (!rows.length) this.workspace.notify('Sin movimientos para ese serial.', 'info');
      },
      error: this.error,
    });
  }

  count() {
    const serials = this.scanned
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const branchId = this.workspace.branchId();
    this.http
      .post<{ missing: string[]; extra: string[] }>(this.url + 'count', { branchId, serials })
      .subscribe({
        next: (report) => {
          if (branchId === this.workspace.branchId()) this.report = report;
        },
        error: this.error,
      });
  }

  name(id?: number) {
    return this.workspace.branches().find((b) => b.id === id)?.name ?? '—';
  }

  print() {
    window.print();
  }
}
