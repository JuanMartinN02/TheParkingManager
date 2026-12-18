import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import {
  addVehicle, getApartment, listAuthorizations, listVehicles, listVisitorPasses, removeVehicle,
  type Apartment, type Authorization, type Vehicle, type VisitorPass,
} from '../../api/apartments';
import { mapUrl } from '../../api/properties';
import { useProperty } from '../../auth/PropertyContext';
import { useSession } from '../../auth/SessionContext';
import { ActionDialog } from '../../components/ActionDialog';
import { FormError } from '../../components/FormError';
import { StatusFlag } from '../../components/StatusFlag';
import { describeCar } from '../../format';
import { describeParking } from '../admin/apartmentRows';
import { Card, EmptyBox, Section } from '../admin/DetailParts';
import { VehicleFormDialog } from '../admin/VehicleFormDialog';
import { VisitorPassSection } from '../admin/VisitorPassSection';

type Loaded = { apartment: Apartment; vehicles: Vehicle[]; authorizations: Authorization[]; passes: VisitorPass[] };

type OpenDialog = { kind: 'addCar' } | { kind: 'removeCar'; vehicle: Vehicle } | null;

// The resident's only screen, built for a phone: their cars, their parking (read-only) and visitor passes
export function ResidentHomePage() {
  const { me } = useSession();
  const { property } = useProperty();
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [version, setVersion] = useState(0);
  const propertyId = me?.propertyId;
  const apartmentId = me?.apartmentId;

  useEffect(() => {
    if (!propertyId || !apartmentId) return;
    let cancelled = false;
    setError(null);
    Promise.all([
      getApartment(propertyId, apartmentId),
      listVehicles(propertyId, apartmentId),
      listAuthorizations(propertyId, apartmentId),
      listVisitorPasses(propertyId, apartmentId),
    ])
      .then(([apartment, vehicles, authorizations, passes]) => {
        if (!cancelled) setLoaded({ apartment, vehicles, authorizations, passes });
      })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load your apartment"); });
    return () => { cancelled = true; };
  }, [propertyId, apartmentId, version]);

  if (!propertyId || !apartmentId) return <FormError message="Your account has no apartment. Contact your property office." />;
  if (error) return <FormError message={error} />;
  if (!loaded) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;

  const { apartment, vehicles, authorizations, passes } = loaded;
  const map = property ? mapUrl(property) : null;
  const unit = apartment.unitNumber ?? '';
  const maxVehicles = apartment.maxVehicles ?? 0;
  const atCarLimit = vehicles.length >= maxVehicles;

  function done() {
    setDialog(null);
    setVersion((v) => v + 1);
  }

  return (
    // 48px buttons: this screen is used with a thumb, often outside
    <Stack spacing={2.75} sx={{ maxWidth: 600, '& .MuiButton-root': { minHeight: 48 } }}>
      <Box>
        <Typography variant="h1">Unit {unit}</Typography>
        <Typography color="text.secondary" sx={{ mt: 0.5 }}>{property?.name}</Typography>
        {/* Opens the image alone: the phone's pinch-zoom works there, and residents can show visitors where to park */}
        {map && <Button variant="outlined" href={map} target="_blank" rel="noopener" sx={{ mt: 1.5 }}>Property map</Button>}
      </Box>

      <Section title="Your cars" note={`${vehicles.length} of ${maxVehicles} allowed`}>
        {vehicles.length === 0 && <EmptyBox>No cars registered.</EmptyBox>}
        {vehicles.map((vehicle) => (
          <Card key={vehicle.id} plate title={vehicle.plate ?? ''}
                subtitle={`${describeCar(vehicle)}${vehicle.color ? `, ${vehicle.color.toLowerCase()}` : ''}`}
                action={<Button color="error" onClick={() => setDialog({ kind: 'removeCar', vehicle })}>Remove</Button>} />
        ))}
        <Box>
          <Button variant="outlined" onClick={() => setDialog({ kind: 'addCar' })} disabled={atCarLimit}>Add a car</Button>
          {atCarLimit && (
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
              At your limit. Remove a car, or ask your property office to allow more.
            </Typography>
          )}
        </Box>
      </Section>

      <Section title="Your parking">
        <ResidentParking authorizations={authorizations} hasCars={vehicles.length > 0} />
      </Section>

      <Section title="Visitor passes" note={`${passes.length} of ${apartment.maxVisitorPasses ?? 0} in use`}>
        <VisitorPassSection propertyId={propertyId} apartment={apartment} passes={passes} onChanged={done} forResident />
      </Section>

      <Box>
        <Button variant="text" onClick={() => navigate('/change-password')} sx={{ px: 0 }}>Change password</Button>
      </Box>

      {dialog?.kind === 'addCar' && (
        <VehicleFormDialog unitNumber={unit} showNotes={false} onSave={(input) => addVehicle(propertyId, apartmentId, input)}
                           onSaved={done} onClose={() => setDialog(null)} />
      )}

      {dialog?.kind === 'removeCar' && (
        <ActionDialog title={`Remove ${dialog.vehicle.plate}?`} submitLabel="Remove car" destructive onClose={() => setDialog(null)}
                      onSubmit={async () => { await removeVehicle(propertyId, apartmentId, dialog.vehicle.id!); done(); }}>
          <Typography>
            From then on, tow operators see this plate as <strong>Not registered</strong>, and the car can be towed.
          </Typography>
        </ActionDialog>
      )}
    </Stack>
  );
}

// Read-only: permits and spots are given by the property office. Expired ones are left out, they cover nothing
function ResidentParking({ authorizations, hasCars }: { authorizations: Authorization[]; hasCars: boolean }) {
  const active = authorizations.filter((a) => a.active);

  if (active.length === 0) {
    return (
      <EmptyBox>
        {hasCars ? (
          <>
            <Box sx={{ mb: 0.75 }}><StatusFlag flag="noPermit" label="No active permit or reserved spot" /></Box>
            Tow operators see your cars as "No active permit". Contact your property office.
          </>
        ) : 'No active permit or reserved spot.'}
      </EmptyBox>
    );
  }

  return (
    <>
      {active.map((item) => <Card key={item.id} title={describeParking(item)} />)}
    </>
  );
}