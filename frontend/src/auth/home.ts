import type { Me } from '../api/auth';

// Where each role lands after signing in
export function homeFor(me: Me): string {
  switch (me.role) {
    case 'TOWING_OPERATOR':
      return '/lookup';
    case 'SUPER_ADMIN':
    case 'PROPERTY_ADMIN':
      // There's no /admin page: an unknown address sends people "home", which would point back here forever
      return '/admin/apartments';
    case 'RESIDENT':
      return '/me';
    default:
      return '/login';  
  }
}