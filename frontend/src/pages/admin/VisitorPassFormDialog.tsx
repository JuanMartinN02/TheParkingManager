import { useState } from 'react';
import { Stack, TextField, Typography } from '@mui/material';
import type { VisitorPassInput } from '../../api/apartments';
import { ActionDialog } from '../../components/ActionDialog';

type Props = {
  unitNumber: string;
  passHours: string;
  onSave: (input: VisitorPassInput) => Promise<unknown>;
  onSaved: () => void;
  onClose: () => void;
};

// For residents who call the office. Residents will make their own from the resident portal
export function VisitorPassFormDialog({ unitNumber, passHours, onSave, onSaved, onClose }: Props) {
  const [plate, setPlate] = useState('');
  const [make, setMake] = useState('');
  const [color, setColor] = useState('');

  async function submit() {
    // Empty make or color go as "": the backend stores them as "not given"
    await onSave({ plate, make, color });
    onSaved();
  }

  return (
    <ActionDialog title={`Visitor pass for unit ${unitNumber}`} submitLabel="Create pass" onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          <Typography color="text.secondary">It starts now and lasts {passHours}. The time can't be changed later: cancel it and create a new one.</Typography>
          <TextField label="Visitor's plate" value={plate} onChange={(e) => setPlate(e.target.value)} required autoFocus
                     error={!!errors.plate} helperText={errors.plate}
                     slotProps={{ htmlInput: { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false } }} />
          <Stack direction="row" spacing={2}>
            <TextField label="Make" value={make} onChange={(e) => setMake(e.target.value)} placeholder="Toyota"
                       error={!!errors.make} helperText={errors.make} slotProps={{ htmlInput: { maxLength: 50 } }} />
            <TextField label="Color" value={color} onChange={(e) => setColor(e.target.value)} placeholder="White"
                       error={!!errors.color} helperText={errors.color} slotProps={{ htmlInput: { maxLength: 50 } }} />
          </Stack>
        </>
      )}
    </ActionDialog>
  );
}