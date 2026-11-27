import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Deja pasar solo si hay sesión; si no, manda a /login. */
export const authGuard: CanActivateFn = async () => {
  // inject() debe ir antes de cualquier await.
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  return auth.usuario() ? true : router.createUrlTree(['/login']);
};
