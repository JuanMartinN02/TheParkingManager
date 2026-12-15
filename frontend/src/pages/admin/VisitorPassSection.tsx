import { useState } from 'react';
import { Box, Button, Typography } from '@mui/material';
import { cancelVisitorPass, createVisitorPass, type ApartmentOverview, type VisitorPass } from '../../api/apartments';
import { useProperty } from '../../auth/PropertyContext';
import { ActionDialog } from '../../components/ActionDialog';
import { formatDateTime } from '../../format';
import { Card, EmptyBox } from './DetailParts';
import { VisitorPassFormDialog } from './VisitorPassFormDialog';

type Props = {
  propertyId: string;
  // Only what this section reads, so the resident's own apartment (a different type) fits too
  apartment: Pick<ApartmentOverview, 'id' | 'unitNumber' | 'maxVisitorPasses' | 'status'>;
  // Only active ones: the API leaves out expired and cancelled passes
  passes: VisitorPass[];
  onChanged: () => void;
  // Residents can't edit the apartment, so the limit hints point them elsewhere
  forResident?: boolean;
};

type OpenDialog = { kind: 'create' } | { kind: 'cancel'; pass: VisitorPass } | null;

export function VisitorPassSection({ propertyId, apartment, passes, onChanged, forResident = false }: Props) {
  const { property } = useProperty();
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const apartmentId = apartment.id!;
  const unit = apartment.unitNumber ?? '';
  const max = apartment.maxVisitorPasses ?? 0;
  const hours = property?.visitorPassDurationHours ?? 24;

  function done() {
    setDialog(null);
    onChanged();
  }

  if (apartment.status === 'MOVED_OUT') {
    return <EmptyBox>None. A move-out cancels the apartment's visitor passes.</EmptyBox>;
  }

  return (
    <>
      {passes.length === 0 && <EmptyBox>No active visitor passes.</EmptyBox>}

      {passes.map((pass) => (
        <Card key={pass.id} plate title={pass.plate ?? ''}
              subtitle={[
                [pass.make, pass.color?.toLowerCase()].filter(Boolean).join(', '),
                `until ${formatDateTime(pass.expiresAt!)}`,
                // Who made it, for when a resident says "I never made that pass"
                `by ${pass.createdByEmail}`,
              ].filter(Boolean).join(' · ')}
              action={<Button color="error" onClick={() => setDialog({ kind: 'cancel', pass })}>Cancel</Button>} />
      ))}

      <Box>
        {/* Same limit the backend enforces; the button just saves a pointless try */}
        <Button variant="outlined" onClick={() => setDialog({ kind: 'create' })} disabled={passes.length >= max}>
          Create a visitor pass
        </Button>
        {max === 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {forResident ? 'Your unit allows no visitor passes.' : 'This unit allows no visitor passes. Edit the apartment to allow some.'}
          </Typography>
        )}
        {max > 0 && passes.length >= max && (
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
            {forResident ? 'At your limit. Cancel a pass to create a new one.' : 'At its limit. Cancel a pass or edit the apartment to allow more.'}
          </Typography>
        )}
      </Box>

      {dialog?.kind === 'create' && (
        <VisitorPassFormDialog unitNumber={unit} passHours={`${hours} hours`} onSaved={done} onClose={() => setDialog(null)}
                               onSave={(input) => createVisitorPass(propertyId, apartmentId, input)} />
      )}

      {dialog?.kind === 'cancel' && (
        <ActionDialog title={`Cancel the pass for ${dialog.pass.plate}?`} submitLabel="Cancel pass" destructive
                      onClose={() => setDialog(null)}
                      onSubmit={async () => { await cancelVisitorPass(propertyId, apartmentId, dialog.pass.id!); done(); }}>
          <Typography>
            It stops covering the car now. From then on, tow operators see this plate as <strong>Not registered</strong>.
          </Typography>
        </ActionDialog>
      )}
    </>
  );
}