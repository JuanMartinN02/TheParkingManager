import { api } from './client';
import type { components } from './schema';

export type SpotOverview = components['schemas']['SpotOverview'];

export function getSpotsOverview(propertyId: string): Promise<SpotOverview[]> {
  return api.get<SpotOverview[]>(`/properties/${propertyId}/spots/overview`);
}