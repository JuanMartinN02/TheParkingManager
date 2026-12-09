import { useState } from 'react';
import { TextField, Typography } from '@mui/material';
import type { CreateUserInput } from '../../api/users';
import { ActionDialog } from '../../components/ActionDialog';

type Props = {
  unitNumber: string;
  onSave: (input: Pick<CreateUserInput, 'name' | 'email' | 'phone'>) => Promise<unknown>;
  onSaved: () => void;
  onClose: () => void;
};

export function ResidentFormDialog({ unitNumber, onSave, onSaved, onClose }: Props) {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');

  async function submit() {
    await onSave({ name, email, phone: phone.trim() === '' ? undefined : phone });
    onSaved();
  }

  return (
    <ActionDialog title={`Add a resident to unit ${unitNumber}`} submitLabel="Add resident" onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus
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