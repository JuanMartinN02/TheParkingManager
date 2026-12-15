import { api } from './client';
import type { components } from './schema';

export type User = components['schemas']['UserResponse'];
export type CreateUserInput = components['schemas']['CreateUserRequest'];
export type ResidentRowInput = components['schemas']['BulkResidentRow'];

// The server makes the password and emails it. Nobody types one
export function createUser(input: CreateUserInput): Promise<User> {
  return api.post<User>('/users', input);
}

// Staff only (property admins, operators, super admins). Super admins only
export function listStaff(): Promise<User[]> {
  return api.get<User[]>('/users');
}

// A new temporary password by email. The one the user has now stops working
export function sendCredentials(userId: string): Promise<User> {
  return api.post<User>(`/users/${userId}/send-credentials`);
}

// All or nothing, and every new resident gets their own email
export function createResidentsBulk(propertyId: string, residents: ResidentRowInput[]): Promise<User[]> {
  return api.post<User[]>(`/properties/${propertyId}/residents/bulk`, { residents });
}

export function deactivateUser(userId: string): Promise<User> {
  return api.post<User>(`/users/${userId}/deactivate`);
}

export function activateUser(userId: string): Promise<User> {
  return api.post<User>(`/users/${userId}/activate`);
}