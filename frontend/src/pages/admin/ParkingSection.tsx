import { useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import {
  createAuthorization, removeAuthorization, renewAuthorization,
  type ApartmentOverview, type Authorization,
} from '../../api/apartments';
import { ActionDialog } from '../../components/ActionDialog';
import { StatusFlag } from '../../components/StatusFlag';
import { formatDate } from '../../format';
import { describeParking, flagFor, parkingName } from './apartmentRows';
import { Card, EmptyBox } from './DetailParts';
import { ParkingFormDialog, type ParkingMode } from './ParkingFormDialog';

type Props = {
  propertyId: string;
  apartment: ApartmentOverview;
  authorizations: Authorization[];
  onChanged: () => void;
};

type OpenDialog = ParkingMode | { kind: 'remove'; authorization: Authorization } | null;

// The apartment's parking with its own buttons. Split out of ApartmentDetail to keep each file readable
export function ParkingSection({ propertyId, apartment, authorizations, onChanged }: Props) {
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const apartmentId = apartment.id!;
  const unit = apartment.unitNumber ?? '';

  // "active" comes from the backend (Houston date). Active ones first, the expired after them
  const active = authorizations.filter((a) => a.active);
  const expired = authorizations.filter((a) => !a.active);
  const hasActivePermit = active.some((a) => !a.spotId);

  function done() {
    setDialog(null);
    onChanged();
  }

  if (apartment.status === 'MOVED_OUT') {
    return <EmptyBox>None. A move-out removes the apartment's parking.</EmptyBox>;
  }

  return (
    <>
      {active.length === 0 && (
        <EmptyBox>
          {flagFor(apartment) === 'noPermit' ? (
            <>
              <Box sx={{ mb: 0.75 }}><StatusFlag flag="noPermit" label="No active permit or reserved spot" /></Box>
              Their cars show as "No active permit" to tow operators.
            </>
          ) : 'No active permit or reserved spot.'}
        </EmptyBox>
      )}

      {active.map((item) => (
        <Card key={item.id} title={describeParking(item)}
             action={<RowButtons onRenew={() => setDialog({ kind: 'renew', authorization: item })}
                                  onRemove={() => setDialog({ kind: 'remove', authorization: item })} />} />
      ))}

      {/* Kept so the admin can renew them. Grey: they cover nothing today */}
      {expired.map((item) => (
        <Card key={item.id} title={parkingName(item)} subtitle={`Expired ${formatDate(item.validUntil!)}`} muted
             action={<RowButtons onRenew={() => setDialog({ kind: 'renew', authorization: item })}
                                  onRemove={() => setDialog({ kind: 'remove', authorization: item })} />} />
      ))}

      <Stack direction="row" spacing={1} sx={{ pt: 0.25 }}>
        <Button variant="outlined" onClick={() => setDialog({ kind: 'permit' })} disabled={hasActivePermit}>Give a permit</Button>
        <Button variant="outlined" onClick={() => setDialog({ kind: 'spot' })}>Assign a spot</Button>
      </Stack>
      {hasActivePermit && (
        <Typography variant="body2" color="text.secondary">It already has an active permit. Renew that one instead.</Typography>
      )}

      {dialog && dialog.kind !== 'remove' && (
        <ParkingFormDialog mode={dialog} propertyId={propertyId} unitNumber={unit} onSaved={done} onClose={() => setDialog(null)}
                           onSave={(spotId, validUntil) => dialog.kind === 'renew'
                             ? renewAuthorization(propertyId, apartmentId, dialog.authorization.id!, validUntil)
                             : createAuthorization(propertyId, apartmentId, { spotId, validUntil })} />
      )}

      {dialog?.kind === 'remove' && (
        <ActionDialog title={`Remove ${parkingName(dialog.authorization)} from unit ${unit}?`} submitLabel="Remove" destructive
                      onClose={() => setDialog(null)}
                      onSubmit={async () => { await removeAuthorization(propertyId, apartmentId, dialog.authorization.id!); done(); }}>
          <Typography>
            {dialog.authorization.spotId
              ? `Spot ${dialog.authorization.spotLabel} becomes free for another apartment.`
              : `Unit ${unit} loses its permit.`}
            {' '}If nothing else is active, its cars show as <strong>No active permit</strong> to tow operators.
          </Typography>
        </ActionDialog>
      )}
    </>
  );
}

function RowButtons({ onRenew, onRemove }: { onRenew: () => void; onRemove: () => void }) {
  return (
    <Stack direction="row" spacing={0.5}>
      <Button onClick={onRenew}>Renew</Button>
      <Button color="error" onClick={onRemove}>Remove</Button>
    </Stack>
  );
}