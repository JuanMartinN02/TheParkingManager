import { useState } from 'react';
import { Stack, TextField } from '@mui/material';
import { ApiError } from '../../api/client';
import type { Apartment, ApartmentInput, ApartmentOverview } from '../../api/apartments';
import { ActionDialog } from '../../components/ActionDialog';

type Props = {
  // Missing = add a new apartment
  apartment?: ApartmentOverview;
  onSave: (input: ApartmentInput) => Promise<Apartment>;
  onSaved: (saved: Apartment) => void;
  onClose: () => void;
};

// "" stays "" so an empty box can be told apart from a real 0
function toNumber(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}

export function ApartmentFormDialog({ apartment, onSave, onSaved, onClose }: Props) {
  // New apartments start with 1 car and 1 visitor, as ESW sets them up (P7)
  const [unitNumber, setUnitNumber] = useState(apartment?.unitNumber ?? '');
  const [maxVehicles, setMaxVehicles] = useState(String(apartment?.maxVehicles ?? 1));
  const [maxVisitorPasses, setMaxVisitorPasses] = useState(String(apartment?.maxVisitorPasses ?? 1));

  async function submit() {
    const vehicles = toNumber(maxVehicles);
    const visitors = toNumber(maxVisitorPasses);
    // The API needs numbers here, so an empty box is stopped before sending
    if (vehicles === null || visitors === null) {
      throw new ApiError(400, 'Fill in both limits', {
        ...(vehicles === null && { maxVehicles: 'Required' }),
        ...(visitors === null && { maxVisitorPasses: 'Required' }),
      });
    }
    onSaved(await onSave({ unitNumber, maxVehicles: vehicles, maxVisitorPasses: visitors }));
  }

  return (
    <ActionDialog title={apartment ? `Edit unit ${apartment.unitNumber}` : 'Add apartment'}
                  submitLabel={apartment ? 'Save' : 'Add apartment'} onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          <TextField label="Unit" value={unitNumber} onChange={(e) => setUnitNumber(e.target.value)} required autoFocus
                     error={!!errors.unitNumber} helperText={errors.unitNumber} />
          <Stack direction="row" spacing={2}>
            <TextField label="Cars allowed" type="number" value={maxVehicles} onChange={(e) => setMaxVehicles(e.target.value)}
                       required slotProps={{ htmlInput: { min: 0 } }} error={!!errors.maxVehicles} helperText={errors.maxVehicles} />
            <TextField label="Visitor passes allowed" type="number" value={maxVisitorPasses}
                       onChange={(e) => setMaxVisitorPasses(e.target.value)} required slotProps={{ htmlInput: { min: 0 } }}
                       error={!!errors.maxVisitorPasses} helperText={errors.maxVisitorPasses} />
          </Stack>
        </>
      )}
    </ActionDialog>
  );
}