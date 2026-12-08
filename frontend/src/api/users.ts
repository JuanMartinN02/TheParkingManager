import { api } from './client';
import type { components } from './schema';

export type User = components['schemas']['UserResponse'];

export function deactivateUser(userId: string): Promise<User> {
  return api.post<User>(`/users/${userId}/deactivate`);
}

export function activateUser(userId: string): Promise<User> {
  return api.post<User>(`/users/${userId}/activate`);
}