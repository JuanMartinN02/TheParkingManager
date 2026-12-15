import { useState } from 'react';
import { Stack, TextField } from '@mui/material';
import { ApiError } from '../../api/client';
import type { Property, PropertyInput } from '../../api/properties';
import { ActionDialog } from '../../components/ActionDialog';

type Props = {
  // Missing = add a new property
  property?: Property;
  onSave: (input: PropertyInput) => Promise<Property>;
  onSaved: (saved: Property) => void;
  onClose: () => void;
};

// "" stays "" so an empty box can be told apart from a real 0
function toNumber(value: string): number | null {
  return value.trim() === '' ? null : Number(value);
}

export function PropertyFormDialog({ property, onSave, onSaved, onClose }: Props) {
  const [name, setName] = useState(property?.name ?? '');
  const [visitorSpots, setVisitorSpots] = useState(String(property?.visitorSpotCapacity ?? ''));
  const [permitSpots, setPermitSpots] = useState(String(property?.permitSpotCapacity ?? ''));
  const [passHours, setPassHours] = useState(String(property?.visitorPassDurationHours ?? 24));

  async function submit() {
    const values = {
      visitorSpotCapacity: toNumber(visitorSpots),
      permitSpotCapacity: toNumber(permitSpots),
      visitorPassDurationHours: toNumber(passHours),
    };
    // The API needs numbers here, so empty boxes are stopped before sending
    const missing = Object.entries(values).filter(([, value]) => value === null);
    if (missing.length > 0) {
      throw new ApiError(400, 'Fill in every number', Object.fromEntries(missing.map(([field]) => [field, 'Required'])));
    }
    onSaved(await onSave({
      name,
      visitorSpotCapacity: values.visitorSpotCapacity!,
      permitSpotCapacity: values.permitSpotCapacity!,
      visitorPassDurationHours: values.visitorPassDurationHours!,
      // Not on the form yet (map upload is v1.1), but an edit must not wipe it
      mapPdfUrl: property?.mapPdfUrl,
    }));
  }

  return (
    <ActionDialog title={property ? `Edit ${property.name}` : 'Add property'}
                  submitLabel={property ? 'Save' : 'Add property'} onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          <TextField label="Name" value={name} onChange={(e) => setName(e.target.value)} required autoFocus
                     error={!!errors.name} helperText={errors.name} />
          <Stack direction="row" spacing={2}>
            <TextField label="Visitor spots" type="number" value={visitorSpots} onChange={(e) => setVisitorSpots(e.target.value)}
                       required slotProps={{ htmlInput: { min: 0 } }}
                       error={!!errors.visitorSpotCapacity} helperText={errors.visitorSpotCapacity} />
            <TextField label="Permit spots" type="number" value={permitSpots} onChange={(e) => setPermitSpots(e.target.value)}
                       required slotProps={{ htmlInput: { min: 0 } }}
                       error={!!errors.permitSpotCapacity} helperText={errors.permitSpotCapacity} />
          </Stack>
          <TextField label="Visitor pass length (hours)" type="number" value={passHours} onChange={(e) => setPassHours(e.target.value)}
                     required slotProps={{ htmlInput: { min: 1 } }}
                     error={!!errors.visitorPassDurationHours}
                     helperText={errors.visitorPassDurationHours ?? 'How long every visitor pass at this property lasts'} />
        </>
      )}
    </ActionDialog>
  );
}