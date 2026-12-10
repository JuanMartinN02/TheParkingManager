import { api } from './client';
import type { components } from './schema';

export type AuditEntry = components['schemas']['AuditEntryResponse'];
export type AuditPage = components['schemas']['AuditPageResponse'];

// Newest first, one page of 50 at a time. No property = every property
export function getAuditLog(propertyId: string | null, page: number): Promise<AuditPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (propertyId) params.set('propertyId', propertyId);
  return api.get<AuditPage>(`/audit-log?${params}`);
}