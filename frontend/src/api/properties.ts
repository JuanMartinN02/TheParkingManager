import { api } from './client';
import type { components } from './schema';

export type Property = components['schemas']['PropertyResponse'];

export function listProperties(): Promise<Property[]> {
  return api.get<Property[]>('/properties');
}

export function getProperty(id: string): Promise<Property> {
  return api.get<Property>(`/properties/${id}`);
}

export type PropertyInput = components['schemas']['PropertyRequest'];

export type SpotCounts = components['schemas']['PropertySpotCounts'];

// Super admins only: spots and spots held today, for every property at once
export function listSpotCounts(): Promise<SpotCounts[]> {
  return api.get<SpotCounts[]>('/properties/spot-counts');
}

export function createProperty(input: PropertyInput): Promise<Property> {
  return api.post<Property>('/properties', input);
}

// The backend replaces every field, so the form sends all of them, even the ones it doesn't show
export function updateProperty(id: string, input: PropertyInput): Promise<Property> {
  return api.put<Property>(`/properties/${id}`, input);
}

export const MAX_MAP_BYTES = 5 * 1024 * 1024;

export function uploadMap(id: string, file: File): Promise<Property> {
  const data = new FormData();
  data.append('file', file);
  return api.upload<Property>(`/properties/${id}/map`, data);
}

export function removeMap(id: string): Promise<void> {
  return api.delete<void>(`/properties/${id}/map`);
}

// The upload time is the map's version: a new map gets a new address, so phones that kept the old one load the new one
export function mapUrl(property: Property): string | null {
  if (!property.id || !property.mapUploadedAt) return null;
  return `/api/properties/${property.id}/map?v=${encodeURIComponent(property.mapUploadedAt)}`;
}