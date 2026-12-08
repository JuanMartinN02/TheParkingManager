import { api } from './client';
import type { components } from './schema';

export type SpotOverview = components['schemas']['SpotOverview'];
export type Spot = components['schemas']['SpotResponse'];

export function getSpotsOverview(propertyId: string): Promise<SpotOverview[]> {
  return api.get<SpotOverview[]>(`/properties/${propertyId}/spots/overview`);
}

// All or nothing: if one label is bad or already exists, none are created
export function createSpotsBulk(propertyId: string, labels: string[]): Promise<Spot[]> {
  return api.post<Spot[]>(`/properties/${propertyId}/spots/bulk`, { labels });
}

export function deleteSpot(propertyId: string, spotId: string): Promise<void> {
  return api.delete<void>(`/properties/${propertyId}/spots/${spotId}`);
}