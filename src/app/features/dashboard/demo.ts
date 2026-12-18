import type { Branch, InventoryMovement } from '../../core/gamexid-service';

export const demoProducts = [
  'Memoria DDR4 16 GB', 'SSD NVMe 1 TB', 'Mouse inalámbrico', 'Teclado mecánico',
  'Ryzen 5 5600', 'Core i5 12400', 'Mother B550', 'GeForce RTX 4060',
  'Monitor 24 pulgadas', 'Auriculares USB', 'Gabinete ATX', 'Fuente 650 W',
];

export function demoInventory(branches: Branch[]) {
  const movements: InventoryMovement[] = [];
  const stock = new Map<number, number>();
  const rows = [];
  const now = new Date();
  for (const branch of branches) {
    const items = demoProducts.map(name => ({ name, received: 0, sold: 0 }));
    let seed = branch.id * 7919;
    function random(limit: number) {
      seed = (seed * 16807) % 2147483647;
      return Math.floor(seed / 2147483647 * limit);
    }
    const volume = branch.code === 'DEP-CENTRAL' ? 10 : 3 + random(5);
    const assortment = demoProducts.length - random(4);
    for (let day = 27; day >= 0; day--) {
      const lots = 2 + random(volume);
      for (let lot = 0; lot < lots; lot++) {
        const productId = (branch.id + random(assortment)) % items.length;
        const item = items[productId];
        const received = 2 + random(volume * 2);
        item.received += received;
        const sold = random(item.received - item.sold + 1);
        item.sold += sold;
        const hour = 8 + Math.floor(lot * 11 / lots);
        for (const type of ['Ingreso', 'Venta'] as const) {
          const incoming = type === 'Ingreso';
          const quantity = incoming ? received : sold;
          if (!quantity) continue;
          const id = movements.length + 1;
          const time = new Date(now);
          time.setDate(now.getDate() - day);
          time.setHours(hour, (incoming ? 0 : 30) + random(30), 0, 0);
          movements.push({
            id, type,
            destinationBranchId: incoming ? branch.id : undefined,
            sourceBranchId: incoming ? undefined : branch.id,
            createdAtUtc: new Date(Math.min(time.getTime(), now.getTime())).toISOString(),
            items: [{ id, productId, quantity }],
          });
        }
      }
    }
    const received = items.reduce((sum, item) => sum + item.received, 0);
    const sold = items.reduce((sum, item) => sum + item.sold, 0);
    rows.push({ branch, items, received, sold });
    stock.set(branch.id, received - sold);
  }
  movements.sort((a, b) => b.createdAtUtc.localeCompare(a.createdAtUtc) || b.id - a.id);
  return { movements, stock, rows };
}
