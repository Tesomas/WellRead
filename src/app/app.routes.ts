import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth.guard';
import { AuthCallbackComponent } from './features/login/auth-callback.component';
import { LoginComponent } from './features/login/login.component';
import { PlaceholderComponent } from './shared/placeholder.component';

export const routes: Routes = [
  {
    path: 'login',
    component: LoginComponent,
    canActivate: [guestGuard],
    title: 'Sign in · WellRead',
  },
  { path: 'auth/callback', component: AuthCallbackComponent, title: 'Signing in · WellRead' },
  {
    path: '',
    canActivateChild: [authGuard],
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'today' },
      {
        path: 'today',
        component: PlaceholderComponent,
        data: { title: 'Today' },
        title: 'Today · WellRead',
      },
      {
        path: 'books',
        component: PlaceholderComponent,
        data: { title: 'Books' },
        title: 'Books · WellRead',
      },
      {
        path: 'history',
        component: PlaceholderComponent,
        data: { title: 'History' },
        title: 'History · WellRead',
      },
      {
        path: 'export',
        component: PlaceholderComponent,
        data: { title: 'Export' },
        title: 'Export · WellRead',
      },
      { path: '**', redirectTo: 'today' },
    ],
  },
];
