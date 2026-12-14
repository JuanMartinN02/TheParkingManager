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

export function createProperty(input: PropertyInput): Promise<Property> {
  return api.post<Property>('/properties', input);
}

// The backend replaces every field, so the form sends all of them, even the ones it doesn't show
export function updateProperty(id: string, input: PropertyInput): Promise<Property> {
  return api.put<Property>(`/properties/${id}`, input);
}