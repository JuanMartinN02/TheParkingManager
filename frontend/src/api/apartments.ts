import { api } from './client';
import type { components } from './schema';

export type ApartmentOverview = components['schemas']['ApartmentOverview'];
export type ParkingSummary = components['schemas']['AuthorizationSummary'];
export type Vehicle = components['schemas']['VehicleResponse'];
export type Resident = components['schemas']['UserResponse'];
export type Apartment = components['schemas']['ApartmentResponse'];
export type ApartmentInput = components['schemas']['ApartmentRequest'];
export type VehicleInput = components['schemas']['VehicleRequest'];
export type MoveOutResult = components['schemas']['MoveOutResponse'];
export type Authorization = components['schemas']['AuthorizationResponse'];
export type AuthorizationInput = components['schemas']['CreateAuthorizationRequest'];
export type VisitorPass = components['schemas']['VisitorPassResponse'];
export type VisitorPassInput = components['schemas']['VisitorPassRequest'];

const base = (propertyId: string) => `/properties/${propertyId}/apartments`;

export function getApartmentsOverview(propertyId: string): Promise<ApartmentOverview[]> {
  return api.get<ApartmentOverview[]>(`${base(propertyId)}/overview`);
}

export function createApartment(propertyId: string, input: ApartmentInput): Promise<Apartment> {
  return api.post<Apartment>(base(propertyId), input);
}

// All or nothing: if one is refused, none is created
export function createApartmentsBulk(propertyId: string, apartments: ApartmentInput[]): Promise<Apartment[]> {
  return api.post<Apartment[]>(`${base(propertyId)}/bulk`, { apartments });
}

export function updateApartment(propertyId: string, apartmentId: string, input: ApartmentInput): Promise<Apartment> {
  return api.put<Apartment>(`${base(propertyId)}/${apartmentId}`, input);
}

export function moveOut(propertyId: string, apartmentId: string): Promise<MoveOutResult> {
  return api.post<MoveOutResult>(`${base(propertyId)}/${apartmentId}/move-out`);
}

// One apartment. Residents use it for their own unit: they can't read the property's apartment list
export function getApartment(propertyId: string, apartmentId: string): Promise<Apartment> {
  return api.get<Apartment>(`${base(propertyId)}/${apartmentId}`);
}

// Super admins only, and the backend refuses any unit that was ever used
export function deleteApartment(propertyId: string, apartmentId: string): Promise<void> {
  return api.delete<void>(`${base(propertyId)}/${apartmentId}`);
}

export function moveIn(propertyId: string, apartmentId: string): Promise<Apartment> {
  return api.post<Apartment>(`${base(propertyId)}/${apartmentId}/move-in`);
}

export function listVehicles(propertyId: string, apartmentId: string): Promise<Vehicle[]> {
  return api.get<Vehicle[]>(`${base(propertyId)}/${apartmentId}/vehicles`);
}

export function addVehicle(propertyId: string, apartmentId: string, input: VehicleInput): Promise<Vehicle> {
  return api.post<Vehicle>(`${base(propertyId)}/${apartmentId}/vehicles`, input);
}

export function removeVehicle(propertyId: string, apartmentId: string, vehicleId: string): Promise<void> {
  return api.delete<void>(`${base(propertyId)}/${apartmentId}/vehicles/${vehicleId}`);
}

export function listResidents(propertyId: string, apartmentId: string): Promise<Resident[]> {
  return api.get<Resident[]>(`${base(propertyId)}/${apartmentId}/residents`);
}

export function listAuthorizations(propertyId: string, apartmentId: string): Promise<Authorization[]> {
  return api.get<Authorization[]>(`${base(propertyId)}/${apartmentId}/authorizations`);
}

// No spotId = a permit. No validUntil = no expiry
export function createAuthorization(propertyId: string, apartmentId: string, input: AuthorizationInput): Promise<Authorization> {
  return api.post<Authorization>(`${base(propertyId)}/${apartmentId}/authorizations`, input);
}

export function renewAuthorization(propertyId: string, apartmentId: string, authorizationId: string,
                                   validUntil: string | undefined): Promise<Authorization> {
  return api.put<Authorization>(`${base(propertyId)}/${apartmentId}/authorizations/${authorizationId}`, { validUntil });
}

export function removeAuthorization(propertyId: string, apartmentId: string, authorizationId: string): Promise<void> {
  return api.delete<void>(`${base(propertyId)}/${apartmentId}/authorizations/${authorizationId}`);
}

// Only the passes that cover a car right now
export function listVisitorPasses(propertyId: string, apartmentId: string): Promise<VisitorPass[]> {
  return api.get<VisitorPass[]>(`${base(propertyId)}/${apartmentId}/visitor-passes`);
}

export function createVisitorPass(propertyId: string, apartmentId: string, input: VisitorPassInput): Promise<VisitorPass> {
  return api.post<VisitorPass>(`${base(propertyId)}/${apartmentId}/visitor-passes`, input);
}

// A POST, not a DELETE: the pass is kept with the moment it was cancelled
export function cancelVisitorPass(propertyId: string, apartmentId: string, passId: string): Promise<VisitorPass> {
  return api.post<VisitorPass>(`${base(propertyId)}/${apartmentId}/visitor-passes/${passId}/cancel`);
}