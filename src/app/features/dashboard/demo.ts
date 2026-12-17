import type { Branch, InventoryMovement } from '../../core/gamexid-service';

export const demoProducts = [
  'Memoria DDR4 16 GB', 'SSD NVMe 1 TB', 'Mouse inalámbrico', 'Teclado mecánico',
  'Monitor 24 pulgadas', 'Auriculares USB', 'Gabinete ATX', 'Fuente 650 W',
];

export function demoInventory(branches: Branch[]) {
  const movements: InventoryMovement[] = [];
  const stock = new Map<number, number>();
  const now = new Date();
  for (const branch of branches) {
    let units = 0;
    for (let day = 27; day >= 0; day--) {
      const seed = branch.id * 13 + day * 7;
      const productId = seed % demoProducts.length;
      const received = 8 + (seed * 5) % 23;
      const sold = 2 + seed % 6;
      const events = [
        { type: 'Ingreso', quantity: received },
        { type: 'Venta', quantity: sold },
        { type: 'Venta', quantity: 1 + seed % 4 },
      ] as const;
      for (const [index, event] of events.entries()) {
        const id = movements.length + 1;
        const time = new Date(now);
        time.setDate(now.getDate() - day);
        time.setHours(9 + index * 3, (seed + index * 11) % 60, 0, 0);
        const incoming = event.type === 'Ingreso';
        units += incoming ? event.quantity : -event.quantity;
        movements.push({
          id, type: event.type,
          destinationBranchId: incoming ? branch.id : undefined,
          sourceBranchId: incoming ? undefined : branch.id,
          createdAtUtc: new Date(Math.min(time.getTime(), now.getTime())).toISOString(),
          items: [{ id, productId, quantity: event.quantity }],
        });
      }
    }
    stock.set(branch.id, units);
  }
  movements.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc) || b.id - a.id);
  return { movements, stock };
}
