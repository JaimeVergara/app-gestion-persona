import { Routes } from '@angular/router';
import { Layout } from './core/layout/layout';
import { adminGuard, authGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  {
    path: 'login',
    title: 'Ingresar',
    loadComponent: () => import('./features/login/login').then(m => m.Login),
  },
  {
    path: '',
    component: Layout,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      {
        path: 'dashboard',
        title: 'Dashboard',
        loadComponent: () => import('./features/dashboard/dashboard').then(m => m.Dashboard),
      },
      {
        path: 'casos',
        title: 'Casos',
        loadComponent: () => import('./features/casos/casos-lista').then(m => m.CasosLista),
      },
      {
        path: 'casos/:id',
        title: 'Detalle del caso',
        loadComponent: () => import('./features/casos/caso-detalle').then(m => m.CasoDetalle),
      },
      {
        path: 'inspectores',
        canActivate: [adminGuard],
        title: 'Inspectores',
        loadComponent: () =>
          import('./features/inspectores/inspectores-lista').then(m => m.InspectoresLista),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
