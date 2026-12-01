import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

/** Deja pasar solo si hay sesión; si no, manda a /login. También carga el perfil (rol). */
export const authGuard: CanActivateFn = async () => {
  // inject() debe ir antes de cualquier await.
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  if (!auth.usuario()) return router.createUrlTree(['/login']);
  await auth.cargarPerfil();
  return true;
};

/** Solo administradores; el resto vuelve al dashboard. */
export const adminGuard: CanActivateFn = async () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  await auth.listo;
  await auth.cargarPerfil();
  return auth.esAdmin() ? true : router.createUrlTree(['/dashboard']);
};
