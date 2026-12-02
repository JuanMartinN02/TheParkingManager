import { api } from './client';
import type { components } from './schema';

export type ApartmentOverview = components['schemas']['ApartmentOverview'];
export type ParkingSummary = components['schemas']['AuthorizationSummary'];
export type Vehicle = components['schemas']['VehicleResponse'];
export type Resident = components['schemas']['UserResponse'];

export function getApartmentsOverview(propertyId: string): Promise<ApartmentOverview[]> {
  return api.get<ApartmentOverview[]>(`/properties/${propertyId}/apartments/overview`);
}

export function listVehicles(propertyId: string, apartmentId: string): Promise<Vehicle[]> {
  return api.get<Vehicle[]>(`/properties/${propertyId}/apartments/${apartmentId}/vehicles`);
}

export function listResidents(propertyId: string, apartmentId: string): Promise<Resident[]> {
  return api.get<Resident[]>(`/properties/${propertyId}/apartments/${apartmentId}/residents`);
}