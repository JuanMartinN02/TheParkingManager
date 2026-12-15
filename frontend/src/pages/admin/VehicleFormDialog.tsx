import { useState } from 'react';
import { Stack, TextField } from '@mui/material';
import { ApiError } from '../../api/client';
import type { VehicleInput } from '../../api/apartments';
import { ActionDialog } from '../../components/ActionDialog';

type Props = {
  unitNumber: string;
  // Residents don't get the field: notes are sticker details tow drivers trust, so only admins write them
  showNotes?: boolean;
  onSave: (input: VehicleInput) => Promise<unknown>;
  onSaved: () => void;
  onClose: () => void;
};

export function VehicleFormDialog({ unitNumber, showNotes = true, onSave, onSaved, onClose }: Props) {
  const [plate, setPlate] = useState('');
  const [make, setMake] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [color, setColor] = useState('');
  const [notes, setNotes] = useState('');

  async function submit() {
    // A typed year must be a whole number. Empty is fine: cars from the old app have none
    if (year.trim() !== '' && !Number.isInteger(Number(year))) {
      throw new ApiError(400, 'Check the year', { year: 'Use 4 digits, like 2019' });
    }
    await onSave({
      plate,
      make,
      model,
      year: year.trim() === '' ? undefined : Number(year),
      color,
      notes: showNotes ? notes : undefined,
    });
    onSaved();
  }

  return (
    <ActionDialog title={`Add a car to unit ${unitNumber}`} submitLabel="Add car" onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          <TextField label="Plate" value={plate} onChange={(e) => setPlate(e.target.value)} required autoFocus
                     error={!!errors.plate} helperText={errors.plate}
                     slotProps={{ htmlInput: { autoCapitalize: 'characters', autoCorrect: 'off', spellCheck: false } }} />
          <TextField label="Make" value={make} onChange={(e) => setMake(e.target.value)} required
                     error={!!errors.make} helperText={errors.make} />
          <Stack direction="row" spacing={2}>
            <TextField label="Model" value={model} onChange={(e) => setModel(e.target.value)}
                       error={!!errors.model} helperText={errors.model} />
            <TextField label="Year" value={year} onChange={(e) => setYear(e.target.value)}
                       slotProps={{ htmlInput: { inputMode: 'numeric' } }} error={!!errors.year} helperText={errors.year} />
          </Stack>
          <TextField label="Color" value={color} onChange={(e) => setColor(e.target.value)}
                     error={!!errors.color} helperText={errors.color} />
          {showNotes && (
            <TextField label="Notes" value={notes} onChange={(e) => setNotes(e.target.value)}
                       placeholder="Sticker type and number" error={!!errors.notes} helperText={errors.notes}
                       slotProps={{ htmlInput: { maxLength: 200 } }} />
          )}
        </>
      )}
    </ActionDialog>
  );
}