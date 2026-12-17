import { Routes } from '@angular/router';
import { AuthGuard } from './guards/auth.guard';
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/home/home').then((m) => m.Home),
  },
  {
    path: 'login',
    loadComponent: () => import('./features/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [AuthGuard],
    canActivateChild: [AuthGuard],
    children: [
      { path: 'cuenta', loadComponent: () => import('./features/account/account').then(m => m.Account) },
      { path: 'stock', loadComponent: () => import('./features/stock/stock').then(m => m.Stock) },
      { path: 'arma-tu-pc', loadComponent: () => import('./features/pc-builder/pc-builder').then(m => m.PcBuilder) },
      { path: 'integracion', pathMatch: 'full', redirectTo: 'productos' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('./features/dashboard/dashboard').then((m) => m.Dashboard),
      },
      {
        path: 'productos',
        loadComponent: () =>
          import('./features/productos/productos').then((m) => m.Productos),
      },
      {
        path: 'ingresos',
        loadComponent: () =>
          import('./features/ingresos/ingresos').then((m) => m.Ingresos),
      },
      {
        path: 'sucursales',
        loadComponent: () =>
          import('./features/sucursales/sucursales').then((m) => m.Sucursales),
      },
      {
        path: 'sedes',
        loadComponent: () => import('./features/branches/branches').then((m) => m.Branches),
      },
      {
        path: 'movimientos',
        loadComponent: () => import('./features/movements/movements').then((m) => m.Movements),
      },
      { path: 'auditoria', pathMatch: 'full', redirectTo: 'dashboard' },
    ],
  },
  { path: '**', loadComponent: () => import('./features/not-found').then(m => m.NotFound) },
];
