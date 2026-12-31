import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./layouts/main-layout/main-layout').then(m => m.MainLayout),
    children: [
      {
        path: '',
        pathMatch: 'full',
        data: { label: 'Home' },
        loadComponent: () => import('./pages/home/home').then(m => m.Home),
      },
      {
        path: 'search',
        data: { label: 'Search' },
        loadComponent: () => import('./pages/search/search').then(m => m.Search),
      },
      {
        path: 'explore',
        data: { label: 'Explore' },
        loadComponent: () => import('./pages/explore/explore').then(m => m.Explore),
      },
    ],
  },
  {
    path: 'auth',
    loadComponent: () => import('./pages/auth/auth').then(m => m.Auth),
  },
  { path: '**', redirectTo: '/' },
];
