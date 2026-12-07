import { useEffect, useState, type ReactNode } from 'react';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import {
  addVehicle, listResidents, listVehicles, moveIn, moveOut, removeVehicle, updateApartment,
  type ApartmentOverview, type MoveOutResult, type Resident, type Vehicle,
} from '../../api/apartments';
import { ActionDialog } from '../../components/ActionDialog';
import { FormError } from '../../components/FormError';
import { StatusFlag } from '../../components/StatusFlag';
import { describeCar } from '../../format';
import { fonts, tokens } from '../../theme/theme';
import { ApartmentFormDialog } from './ApartmentFormDialog';
import { describeParking, flagFor } from './apartmentRows';
import { VehicleFormDialog } from './VehicleFormDialog';

type Props = {
  propertyId: string;
  apartment: ApartmentOverview;
  // Goes up by one after every change, so this panel reloads too
  version: number;
  // Tells the page something changed: it reloads the list and this panel
  onChanged: () => void;
  onMovedOut: (result: MoveOutResult) => void;
  // Only on narrow screens, where the list and the detail can't sit side by side
  onBack?: () => void;
};

type Loaded = { vehicles: Vehicle[]; residents: Resident[] };

// Only one dialog can be open, so one state value says which (and for what)
type OpenDialog =
  | { kind: 'edit' }
  | { kind: 'moveOut' }
  | { kind: 'addCar' }
  | { kind: 'removeCar'; vehicle: Vehicle }
  | null;

function residentState(resident: Resident): string {
  if (!resident.active) return 'Deactivated';
  if (resident.mustChangePassword) return "Hasn't changed the temporary password";
  return 'Active account';
}

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mb: 1 }}>
        <Typography variant="h2">{title}</Typography>
        {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
      </Stack>
      <Stack spacing={0.75}>{children}</Stack>
    </Box>
  );
}

function Card({ title, subtitle, plate = false, action }: { title: string; subtitle?: string; plate?: boolean; action?: ReactNode }) {
  return (
    <Stack direction="row" sx={{ bgcolor: 'background.paper', borderRadius: 1, px: 1.75, py: 1.5, alignItems: 'center', gap: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={plate ? { fontFamily: fonts.display, fontWeight: 600, fontSize: 20, letterSpacing: '0.03em', lineHeight: 1.1 } : { fontWeight: 500 }}>
          {title}
        </Typography>
        {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
      </Box>
      {action}
    </Stack>
  );
}

function EmptyBox({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ border: `2px dashed ${tokens.line}`, borderRadius: 1, p: 1.75, color: 'text.secondary', fontSize: 15 }}>
      {children}
    </Box>
  );
}

export function ApartmentDetail({ propertyId, apartment, version, onChanged, onMovedOut, onBack }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const apartmentId = apartment.id;
  const unit = apartment.unitNumber ?? '';

  // A different apartment starts from a spinner. A reload of the same one keeps the old data until the new arrives
  useEffect(() => {
    setLoaded(null);
    setDialog(null);
    setActionError(null);
  }, [apartmentId]);

  useEffect(() => {
    if (!apartmentId) return;
    // Clicking quickly through the list starts several requests. Only the last apartment's answer may show
    let cancelled = false;
    setError(null);

    Promise.all([listVehicles(propertyId, apartmentId), listResidents(propertyId, apartmentId)])
      .then(([vehicles, residents]) => { if (!cancelled) setLoaded({ vehicles, residents }); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load this apartment"); });

    return () => { cancelled = true; };
  }, [propertyId, apartmentId, version]);

  if (!apartmentId) return null;

  const movedOut = apartment.status === 'MOVED_OUT';
  const parking = apartment.activeAuthorizations ?? [];
  const maxVehicles = apartment.maxVehicles ?? 0;
  const atCarLimit = loaded !== null && loaded.vehicles.length >= maxVehicles;

  // Every action ends the same way: close the dialog and reload what changed
  function done() {
    setDialog(null);
    onChanged();
  }

  async function handleMoveIn() {
    setActionError(null);
    try {
      await moveIn(propertyId, apartmentId!);
      onChanged();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Couldn't move in. Try again");
    }
  }

  return (
    <Stack spacing={2.75}>
      {onBack && <Button variant="text" onClick={onBack} sx={{ alignSelf: 'flex-start', px: 0 }}>Back to apartments</Button>}

      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="h1">Unit {unit}</Typography>
        {movedOut && <StatusFlag flag="movedOut" />}
        <Stack direction="row" spacing={1} sx={{ ml: 'auto' }}>
          <Button variant="outlined" onClick={() => setDialog({ kind: 'edit' })}>Edit</Button>
          {movedOut
            ? <Button variant="contained" onClick={handleMoveIn}>Move in</Button>
            : <Button variant="outlined" color="error" onClick={() => setDialog({ kind: 'moveOut' })} disabled={!loaded}>Move out</Button>}
        </Stack>
      </Stack>

      <FormError message={actionError ?? error} />
      {!loaded && !error && <CircularProgress size={28} />}

      {loaded && (
        <>
          <Section title="Cars" note={`${loaded.vehicles.length} of ${maxVehicles} allowed`}>
            {loaded.vehicles.length === 0 && <EmptyBox>No cars registered.</EmptyBox>}
            {loaded.vehicles.map((vehicle) => (
              <Card key={vehicle.id} plate title={vehicle.plate ?? ''}
                    subtitle={[
                      `${describeCar(vehicle)}${vehicle.color ? `, ${vehicle.color.toLowerCase()}` : ''}`,
                      vehicle.notes,
                    ].filter(Boolean).join(' · ')}
                    action={<Button color="error" onClick={() => setDialog({ kind: 'removeCar', vehicle })}>Remove</Button>} />
            ))}
            {!movedOut && (
              <Box>
                <Button variant="outlined" onClick={() => setDialog({ kind: 'addCar' })} disabled={atCarLimit}>Add a car</Button>
                {atCarLimit && (
                  <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
                    At its limit. Edit the apartment to allow more cars.
                  </Typography>
                )}
              </Box>
            )}
          </Section>

          {/* Parking comes from the overview: the backend already decided what is active, the browser never re-checks dates */}
          <Section title="Parking">
            {movedOut && <EmptyBox>None. A move-out removes the apartment's parking.</EmptyBox>}
            {!movedOut && parking.length === 0 && (
              <EmptyBox>
                {flagFor(apartment) === 'noPermit' ? (
                  <>
                    <Box sx={{ mb: 0.75 }}><StatusFlag flag="noPermit" label="No active permit or reserved spot" /></Box>
                    Their cars show as "No active permit" to tow operators.
                  </>
                ) : 'No active permit or reserved spot.'}
              </EmptyBox>
            )}
            {!movedOut && parking.map((item) => <Card key={describeParking(item)} title={describeParking(item)} />)}
          </Section>

          <Section title="Residents" note={plural(loaded.residents.length, 'account')}>
            {loaded.residents.length === 0 && <EmptyBox>No resident accounts.</EmptyBox>}
            {loaded.residents.map((resident) => (
              <Card key={resident.id} title={resident.email ?? ''} subtitle={residentState(resident)} />
            ))}
          </Section>
        </>
      )}

      {dialog?.kind === 'edit' && (
        <ApartmentFormDialog apartment={apartment} onSave={(input) => updateApartment(propertyId, apartmentId, input)}
                             onSaved={done} onClose={() => setDialog(null)} />
      )}

      {dialog?.kind === 'addCar' && (
        <VehicleFormDialog unitNumber={unit} onSave={(input) => addVehicle(propertyId, apartmentId, input)}
                           onSaved={done} onClose={() => setDialog(null)} />
      )}

      {dialog?.kind === 'removeCar' && (
        <ActionDialog title={`Remove ${dialog.vehicle.plate}?`} submitLabel="Remove car" destructive onClose={() => setDialog(null)}
                      onSubmit={async () => { await removeVehicle(propertyId, apartmentId, dialog.vehicle.id!); done(); }}>
          <Typography>
            It's deleted from unit {unit}. From then on, tow operators see this plate as <strong>Not registered</strong>.
          </Typography>
        </ActionDialog>
      )}

      {dialog?.kind === 'moveOut' && loaded && (
        <ActionDialog title={`Move out unit ${unit}?`} submitLabel="Move out" destructive onClose={() => setDialog(null)}
                      onSubmit={async () => { const result = await moveOut(propertyId, apartmentId); done(); onMovedOut(result); }}>
          <Typography>
            This deletes its {plural(loaded.vehicles.length, 'car')} and all its parking, and deactivates
            its {plural(loaded.residents.filter((r) => r.active).length, 'resident account')}.
          </Typography>
          <Typography>Its cars will show as <strong>Not registered</strong> to tow operators. This can't be undone.</Typography>
        </ActionDialog>
      )}
    </Stack>
  );
}