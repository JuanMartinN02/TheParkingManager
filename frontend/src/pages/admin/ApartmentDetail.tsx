import { useEffect, useRef, useState } from 'react';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import {
  addVehicle, deleteApartment, listAuthorizations, listResidents, listVehicles, listVisitorPasses, moveIn, moveOut, removeVehicle, updateApartment,
  type ApartmentOverview, type Authorization, type MoveOutResult, type Resident, type Vehicle, type VisitorPass,
} from '../../api/apartments';
import { activateUser, createUser, deactivateUser, sendCredentials } from '../../api/users';
import { useSession } from '../../auth/SessionContext';
import { ActionDialog } from '../../components/ActionDialog';
import { FormError } from '../../components/FormError';
import { StatusFlag } from '../../components/StatusFlag';
import { describeCar, formatDateTime, formatPhone } from '../../format';
import { ApartmentFormDialog } from './ApartmentFormDialog';
import { Card, EmptyBox, Section } from './DetailParts';
import { ParkingSection } from './ParkingSection';
import { ResidentFormDialog } from './ResidentFormDialog';
import { VehicleFormDialog } from './VehicleFormDialog';
import { VisitorPassSection } from './VisitorPassSection';

type Props = {
  propertyId: string;
  apartment: ApartmentOverview;
  // Goes up by one after every change, so this panel reloads too
  version: number;
  // Tells the page something changed: it reloads the list and this panel
  onChanged: () => void;
  onMovedOut: (result: MoveOutResult) => void;
  onDeleted: (unitNumber: string) => void;
  // Only on narrow screens, where the list and the detail can't sit side by side
  onBack?: () => void;
};

type Loaded = { vehicles: Vehicle[]; residents: Resident[]; authorizations: Authorization[]; passes: VisitorPass[] };

// Only one dialog can be open, so one state value says which (and for what)
type OpenDialog =
  | { kind: 'edit' }
  | { kind: 'moveOut' }
  | { kind: 'delete' }
  | { kind: 'addCar' }
  | { kind: 'removeCar'; vehicle: Vehicle }
  | { kind: 'deactivate'; resident: Resident }
  | { kind: 'addResident' }
  | { kind: 'sendCredentials'; resident: Resident }
  | null;

// What the admin needs to know about an account, most urgent first
function residentState(resident: Resident): string {
  if (!resident.active) return 'Deactivated';
  if (resident.credentialsStatus === 'PENDING') return 'Sending credentials…';
  if (resident.mustChangePassword) {
    return resident.credentialsSentAt
      ? `Credentials sent ${formatDateTime(resident.credentialsSentAt)}, hasn't signed in yet`
      : "Hasn't changed the temporary password";
  }
  return 'Active account';
}

// Only for active accounts: a deactivated one gets no email anyway
function emailFailed(resident: Resident): boolean {
  return resident.active === true && resident.credentialsStatus === 'FAILED';
}

function residentDetails(resident: Resident): string {
  return [resident.name ? resident.email : null, resident.phone ? formatPhone(resident.phone) : null, residentState(resident)]
    .filter(Boolean).join(' · ');
}

// Sending runs in the background on the server, so "Sending…" is re-checked a few times, then left alone
const PENDING_CHECKS = 5;
const PENDING_CHECK_MS = 4000;

function plural(count: number, word: string): string {
  return `${count} ${word}${count === 1 ? '' : 's'}`;
}

export function ApartmentDetail({ propertyId, apartment, version, onChanged, onMovedOut, onDeleted, onBack }: Props) {
  const { me } = useSession();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const pendingChecksLeft = useRef(PENDING_CHECKS);
  const apartmentId = apartment.id;
  const unit = apartment.unitNumber ?? '';

  // A different apartment starts from a spinner. A reload of the same one keeps the old data until the new arrives
  useEffect(() => {
    setLoaded(null);
    setDialog(null);
    setActionError(null);
    pendingChecksLeft.current = PENDING_CHECKS;
  }, [apartmentId]);

  useEffect(() => {
    if (!apartmentId) return;
    // Clicking quickly through the list starts several requests. Only the last apartment's answer may show
    let cancelled = false;
    setError(null);

    Promise.all([
      listVehicles(propertyId, apartmentId),
      listResidents(propertyId, apartmentId),
      listAuthorizations(propertyId, apartmentId),
      listVisitorPasses(propertyId, apartmentId),
    ])
      .then(([vehicles, residents, authorizations, passes]) => {
        if (!cancelled) setLoaded({ vehicles, residents, authorizations, passes });
      })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load this apartment"); });

    return () => { cancelled = true; };
  }, [propertyId, apartmentId, version]);

  const hasPending = loaded?.residents.some((resident) => resident.credentialsStatus === 'PENDING') ?? false;
  useEffect(() => {
    if (!hasPending || pendingChecksLeft.current <= 0) return;
    const timer = setTimeout(() => {
      pendingChecksLeft.current -= 1;
      onChanged();
    }, PENDING_CHECK_MS);
    return () => clearTimeout(timer);
  }, [hasPending, loaded, onChanged]);

  if (!apartmentId) return null;

  const movedOut = apartment.status === 'MOVED_OUT';
  const maxVehicles = apartment.maxVehicles ?? 0;
  const atCarLimit = loaded !== null && loaded.vehicles.length >= maxVehicles;
  // Delete is for a unit created by mistake, so it's only offered when nothing is in it.
  // The backend also checks history this screen doesn't load (ended visitor passes)
  const canDelete = me?.role === 'SUPER_ADMIN' && loaded !== null && loaded.vehicles.length === 0
    && loaded.authorizations.length === 0 && loaded.residents.length === 0 && loaded.passes.length === 0;

  // Every action ends the same way: close the dialog and reload what changed
  function done() {
    setDialog(null);
    onChanged();
  }

  // After a new email is on its way, "Sending…" gets checked again
  function credentialsQueued() {
    pendingChecksLeft.current = PENDING_CHECKS;
    done();
  }

  // For one-click actions without a dialog: their error shows at the top of the panel
  async function runNow(action: () => Promise<unknown>, failMessage: string) {
    setActionError(null);
    try {
      await action();
      onChanged();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : failMessage);
    }
  }

  return (
    <Stack spacing={2.75}>
      {onBack && <Button variant="text" onClick={onBack} sx={{ alignSelf: 'flex-start', px: 0 }}>Back to apartments</Button>}

      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
        <Typography variant="h1">Unit {unit}</Typography>
        {movedOut && <StatusFlag flag="movedOut" />}
        <Stack direction="row" sx={{ ml: 'auto', gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" onClick={() => setDialog({ kind: 'edit' })}>Edit</Button>
          {canDelete && <Button variant="outlined" color="error" onClick={() => setDialog({ kind: 'delete' })}>Delete</Button>}
          {movedOut
            ? <Button variant="contained" onClick={() => runNow(() => moveIn(propertyId, apartmentId), "Couldn't move in. Try again")}>Move in</Button>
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

          <Section title="Parking">
            <ParkingSection propertyId={propertyId} apartment={apartment} authorizations={loaded.authorizations} onChanged={onChanged} />
          </Section>

          <Section title="Visitor passes" note={`${loaded.passes.length} of ${apartment.maxVisitorPasses ?? 0} in use`}>
            <VisitorPassSection propertyId={propertyId} apartment={apartment} passes={loaded.passes} onChanged={onChanged} />
          </Section>

          <Section title="Residents" note={plural(loaded.residents.length, 'account')}>
            {loaded.residents.length === 0 && <EmptyBox>No resident accounts.</EmptyBox>}
            {loaded.residents.map((resident) => (
              <Card key={resident.id} title={resident.name || resident.email || ''} subtitle={residentDetails(resident)}
                    muted={!resident.active}
                    // The one account state that needs the admin to do something, so it gets its own red line
                    alert={emailFailed(resident) ? 'Credentials email failed' : undefined}
                    action={resident.active ? (
                      <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <Button variant={emailFailed(resident) ? 'contained' : 'text'}
                                onClick={() => setDialog({ kind: 'sendCredentials', resident })}>
                          {emailFailed(resident) ? 'Send again' : 'Send credentials'}
                        </Button>
                        <Button color="error" onClick={() => setDialog({ kind: 'deactivate', resident })}>Deactivate</Button>
                      </Stack>
                    ) : (
                      // Bringing an account back is harmless, so no "are you sure?"
                      <Button onClick={() => runNow(() => activateUser(resident.id!), "Couldn't reactivate. Try again")}>Reactivate</Button>
                    )} />
            ))}
            {!movedOut && (
              <Box>
                <Button variant="outlined" onClick={() => setDialog({ kind: 'addResident' })}>Add a resident</Button>
              </Box>
            )}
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

      {dialog?.kind === 'addResident' && (
        <ResidentFormDialog unitNumber={unit} onClose={() => setDialog(null)} onSaved={credentialsQueued}
                            onSave={(input) => createUser({ ...input, role: 'RESIDENT', propertyId, apartmentId })} />
      )}

      {dialog?.kind === 'sendCredentials' && (
        <ActionDialog title={`Send credentials to ${dialog.resident.name || dialog.resident.email}?`} submitLabel="Send"
                      onClose={() => setDialog(null)}
                      onSubmit={async () => { await sendCredentials(dialog.resident.id!); credentialsQueued(); }}>
          <Typography>
            A new temporary password goes to <strong>{dialog.resident.email}</strong>. The password they use now stops
            working, and they choose a new one when they sign in.
          </Typography>
        </ActionDialog>
      )}

      {dialog?.kind === 'deactivate' && (
        <ActionDialog title={`Deactivate ${dialog.resident.name || dialog.resident.email}?`} submitLabel="Deactivate" destructive onClose={() => setDialog(null)}
                      onSubmit={async () => { await deactivateUser(dialog.resident.id!); done(); }}>
          <Typography>They can't sign in anymore. The apartment's cars and parking don't change. You can reactivate it later.</Typography>
        </ActionDialog>
      )}

      {dialog?.kind === 'delete' && (
        <ActionDialog title={`Delete unit ${unit}?`} submitLabel="Delete unit" destructive onClose={() => setDialog(null)}
                      onSubmit={async () => { await deleteApartment(propertyId, apartmentId); setDialog(null); onDeleted(unit); }}>
          <Typography>Only for a unit created by mistake. It disappears from this property. This can't be undone.</Typography>
          <Typography>A unit that had people living in it is moved out instead.</Typography>
        </ActionDialog>
      )}

      {dialog?.kind === 'moveOut' && loaded && (
        <ActionDialog title={`Move out unit ${unit}?`} submitLabel="Move out" destructive onClose={() => setDialog(null)}
                      onSubmit={async () => { const result = await moveOut(propertyId, apartmentId); done(); onMovedOut(result); }}>
          <Typography>
            This deletes its {plural(loaded.vehicles.length, 'car')} and all its parking, deactivates
            its {plural(loaded.residents.filter((r) => r.active).length, 'resident account')} and cancels its visitor passes.
          </Typography>
          <Typography>Its cars will show as <strong>Not registered</strong> to tow operators. This can't be undone.</Typography>
        </ActionDialog>
      )}
    </Stack>
  );
}