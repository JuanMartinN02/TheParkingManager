import { useEffect, useState } from 'react';
import { MenuItem, TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import type { Authorization } from '../../api/apartments';
import { getSpotsOverview, type SpotOverview } from '../../api/spots';
import { ActionDialog } from '../../components/ActionDialog';
import { freeSpotsSorted, parkingName } from './apartmentRows';

// One dialog, three jobs: they all come down to "which spot (if any) and until when"
export type ParkingMode =
  | { kind: 'permit' }
  | { kind: 'spot' }
  | { kind: 'renew'; authorization: Authorization };

type Props = {
  mode: ParkingMode;
  propertyId: string;
  unitNumber: string;
  // spotId undefined = permit; validUntil undefined = no expiry
  onSave: (spotId: string | undefined, validUntil: string | undefined) => Promise<unknown>;
  onSaved: () => void;
  onClose: () => void;
};

function titleFor(mode: ParkingMode, unitNumber: string): string {
  if (mode.kind === 'permit') return `Give unit ${unitNumber} a permit`;
  if (mode.kind === 'spot') return `Assign a spot to unit ${unitNumber}`;
  return `Renew ${parkingName(mode.authorization)}`;
}

export function ParkingFormDialog({ mode, propertyId, unitNumber, onSave, onSaved, onClose }: Props) {
  // Renewing an active one starts from its current date. An expired one starts empty: its old date is in the past
  const startDate = mode.kind === 'renew' && mode.authorization.active ? mode.authorization.validUntil ?? '' : '';
  const [validUntil, setValidUntil] = useState(startDate);
  const [spotId, setSpotId] = useState('');
  const [freeSpots, setFreeSpots] = useState<SpotOverview[] | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Only "Assign a spot" needs the list, and it's loaded fresh so a spot taken a minute ago doesn't show as free
  useEffect(() => {
    if (mode.kind !== 'spot') return;
    let cancelled = false;
    getSpotsOverview(propertyId)
      .then((spots) => { if (!cancelled) setFreeSpots(freeSpotsSorted(spots)); })
      .catch((err) => { if (!cancelled) setLoadError(err instanceof ApiError ? err.message : "Can't load the spots"); });
    return () => { cancelled = true; };
  }, [mode.kind, propertyId]);

  async function submit() {
    if (mode.kind === 'spot' && !spotId) {
      throw new ApiError(400, 'Pick a spot', { spotId: 'Required' });
    }
    // The date box gives "2027-11-01", the exact format the API takes. Empty means no expiry
    await onSave(mode.kind === 'spot' ? spotId : undefined, validUntil === '' ? undefined : validUntil);
    onSaved();
  }

  const submitLabel = mode.kind === 'permit' ? 'Give permit' : mode.kind === 'spot' ? 'Assign spot' : 'Renew';

  return (
    <ActionDialog title={titleFor(mode, unitNumber)} submitLabel={submitLabel} onSubmit={submit} onClose={onClose}>
      {(errors) => (
        <>
          {mode.kind === 'spot' && loadError && <Typography color="error">{loadError}</Typography>}
          {mode.kind === 'spot' && freeSpots?.length === 0 && (
            <Typography color="text.secondary">Every spot in this property is taken.</Typography>
          )}
          {mode.kind === 'spot' && freeSpots && freeSpots.length > 0 && (
            <TextField select label="Free spot" value={spotId} onChange={(e) => setSpotId(e.target.value)} required
                       error={!!errors.spotId} helperText={errors.spotId}>
              {freeSpots.map((spot) => <MenuItem key={spot.id} value={spot.id}>{spot.label}</MenuItem>)}
            </TextField>
          )}
          <TextField label="Valid until" type="date" value={validUntil} onChange={(e) => setValidUntil(e.target.value)}
                     error={!!errors.validUntil}
                     helperText={errors.validUntil ?? 'Leave empty for no expiry. The last day still counts.'}
                     slotProps={{ inputLabel: { shrink: true } }} />
        </>
      )}
    </ActionDialog>
  );
}