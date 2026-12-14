import type { User } from '../../api/users';
import type { Role } from '../../api/auth';
import { formatDateTime } from '../../format';

// Shared by the residents on an apartment and the Users screen, so an account reads the same everywhere

export const ROLE_LABELS: Record<Role, string> = {
  SUPER_ADMIN: 'ESW super admin',
  TOWING_OPERATOR: 'Tow operator',
  PROPERTY_ADMIN: 'Property admin',
  RESIDENT: 'Resident',
};

// What the admin needs to know about an account, most urgent first
export function accountState(user: User): string {
  if (!user.active) return 'Deactivated';
  if (user.credentialsStatus === 'PENDING') return 'Sending credentials…';
  if (user.mustChangePassword) {
    return user.credentialsSentAt
      ? `Credentials sent ${formatDateTime(user.credentialsSentAt)}, hasn't signed in yet`
      : "Hasn't changed the temporary password";
  }
  return 'Active account';
}

// Only for active accounts: a deactivated one gets no email anyway
export function emailFailed(user: User): boolean {
  return user.active === true && user.credentialsStatus === 'FAILED';
}