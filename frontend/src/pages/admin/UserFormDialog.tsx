import { useState } from 'react';
import { MenuItem, TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import type { Role } from '../../api/auth';
import type { Property } from '../../api/properties';
import type { CreateUserInput } from '../../api/users';
import { ActionDialog } from '../../components/ActionDialog';
import { ROLE_LABELS } from './accounts';

type StaffRole = Exclude<Role, 'RESIDENT'>;

// Residents are added on their apartment, so they're not offered here
const STAFF_ROLES: StaffRole[] = ['PROPERTY_ADMIN', 'TOWING_OPERATOR', 'SUPER_ADMIN'];

type Props = {
  properties: Property[];
  onSave: (input: CreateUserInput) => Promise<unknown>;
  onSaved: () => void;
  onClose: () => void;
};

export function UserFormDialog({ properties, onSave, onSaved, onClose }: Props) {
  const [role, setRole] = useState<StaffRole>('PROPERTY_ADMIN');
  const [propertyId, setPropertyId] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  const needsProperty = role === 'PROPERTY_ADMIN';

  async function submit() {
    // The backend would refuse it too, but only here can the message sit under the right field
    if (needsProperty && propertyId === '') {
      throw new ApiError(400, 'Pick the property this admin works on', { propertyId: 'Required' });
    }
    await onSave({
      role,
      name,
      email,
      phone: phone.trim() === '' ? undefined : phone,
      // Only property admins belong to a property. Operators and super admins work on all of them
      propertyId: needsProperty ? propertyId : undefined,
    });
    onSaved();
  }

  return (
    <ActionDialog title="Add user" submitLabel="Add user" onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          <TextField select label="Role" value={role} onChange={(e) => setRole(e.target.value as StaffRole)} required>
            {STAFF_ROLES.map((r) => <MenuItem key={r} value={r}>{ROLE_LABELS[r]}</MenuItem>)}
          </TextField>
          {needsProperty && (
            <TextField select label="Property" value={propertyId} onChange={(e) => setPropertyId(e.target.value)} required
                       error={!!errors.propertyId} helperText={errors.propertyId}>
              {properties.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
            </TextField>
          )}
          {role === 'SUPER_ADMIN' && (
            <Typography variant="body2" color="text.secondary">
              A super admin sees and changes everything, in every property, including other accounts.
            </Typography>
          )}
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required
                     error={!!errors.name} helperText={errors.name} />
          <TextField label="Email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required
                     error={!!errors.email} helperText={errors.email}
                     slotProps={{ htmlInput: { autoCapitalize: 'off', autoCorrect: 'off', spellCheck: false } }} />
          <TextField label="Phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)}
                     placeholder="(713) 555-0141" error={!!errors.phone} helperText={errors.phone} />
          <Typography variant="body2" color="text.secondary">
            They get an email with a temporary password and choose their own the first time they sign in.
          </Typography>
        </>
      )}
    </ActionDialog>
  );
}