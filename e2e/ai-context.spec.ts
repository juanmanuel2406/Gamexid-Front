import { test, expect } from '@playwright/test';
import { mockInventory } from './mock-api';

test('envía las respuestas previas como contexto y las borra al cambiar de sucursal', async ({ page }) => {
  await mockInventory(page);
  await page.route('**/api/access/me', r => r.fulfill({ json: { id: 1, fullName: 'QA', role: 'Administrator' } }));
  await page.route('**/api/chat/status', r => r.fulfill({ json: { configured: true } }));
  const requests: any[] = [];
  await page.route('**/api/chat/ask', r => {
    requests.push(r.request().postDataJSON());
    return r.fulfill({ json: { respuesta: 'Primero RAM; segundo SSD.', productos: [], fuentes: [], consultadoUtc: new Date().toISOString() } });
  });
  await page.goto('/productos');
  await page.getByLabel('Abrir asistente de productos y pedidos').click();
  for (const text of ['Compará RAM y SSD', 'Explicame lo segundo']) {
    await page.getByLabel('Mensaje al asistente').fill(text);
    await page.getByLabel('Enviar consulta').click();
    await expect(page.getByRole('button', { name: 'Limpiar chat', exact: true })).toBeEnabled();
  }
  expect(requests[0].historial).toEqual([]);
  expect(requests[1].historial).toEqual([
    { rol: 'usuario', texto: 'Compará RAM y SSD' },
    { rol: 'asistente', texto: 'Primero RAM; segundo SSD.' },
  ]);
  await page.getByLabel('Cerrar asistente').click();
  await page.getByLabel('Sucursal de trabajo').selectOption('10');
  await page.getByLabel('Abrir asistente de productos y pedidos').click();
  await page.getByLabel('Mensaje al asistente').fill('Hola');
  await page.getByLabel('Enviar consulta').click();
  await expect.poll(() => requests.length).toBe(3);
  expect(requests[2].historial).toEqual([]);
  expect(requests[2].sucursalId).toBe(10);
});
