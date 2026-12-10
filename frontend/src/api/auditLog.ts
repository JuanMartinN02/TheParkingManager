import { api } from './client';
import type { components } from './schema';

export type AuditEntry = components['schemas']['AuditEntryResponse'];
export type AuditPage = components['schemas']['AuditPageResponse'];

// Same names as the backend's AuditCategory
export type AuditCategory = 'PROPERTIES' | 'APARTMENTS' | 'CARS' | 'PARKING' | 'SPOTS' | 'VISITOR_PASSES' | 'ACCOUNTS';

// Every filter is optional. Days as "2026-12-10", in Houston time; "to" includes that whole day
export type AuditFilters = {
  propertyId: string | null;
  category: AuditCategory | null;
  from: string;
  to: string;
};

// Newest first, one page of 50 at a time
export function getAuditLog(filters: AuditFilters, page: number): Promise<AuditPage> {
  const params = new URLSearchParams({ page: String(page) });
  if (filters.propertyId) params.set('propertyId', filters.propertyId);
  if (filters.category) params.set('category', filters.category);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  return api.get<AuditPage>(`/audit-log?${params}`);
}