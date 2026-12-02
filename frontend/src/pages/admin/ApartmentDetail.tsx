import { useEffect, useState, type ReactNode } from 'react';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import { listResidents, listVehicles, type ApartmentOverview, type Resident, type Vehicle } from '../../api/apartments';
import { FormError } from '../../components/FormError';
import { StatusFlag } from '../../components/StatusFlag';
import { describeCar } from '../../format';
import { fonts, tokens } from '../../theme/theme';
import { describeParking, flagFor } from './apartmentRows';

type Props = {
  propertyId: string;
  apartment: ApartmentOverview;
  // Only on narrow screens, where the list and the detail can't sit side by side
  onBack?: () => void;
};

type Loaded = { vehicles: Vehicle[]; residents: Resident[] };

function residentState(resident: Resident): string {
  if (!resident.active) return 'Deactivated';
  if (resident.mustChangePassword) return "Hasn't changed the temporary password";
  return 'Active account';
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

function Card({ title, subtitle, plate = false }: { title: string; subtitle?: string; plate?: boolean }) {
  return (
    <Box sx={{ bgcolor: 'background.paper', borderRadius: 1, px: 1.75, py: 1.5 }}>
      <Typography sx={plate ? { fontFamily: fonts.display, fontWeight: 600, fontSize: 20, letterSpacing: '0.03em', lineHeight: 1.1 } : { fontWeight: 500 }}>
        {title}
      </Typography>
      {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
    </Box>
  );
}

function EmptyBox({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ border: `2px dashed ${tokens.line}`, borderRadius: 1, p: 1.75, color: 'text.secondary', fontSize: 15 }}>
      {children}
    </Box>
  );
}

export function ApartmentDetail({ propertyId, apartment, onBack }: Props) {
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const apartmentId = apartment.id;

  useEffect(() => {
    if (!apartmentId) return;
    // Clicking quickly through the list starts several requests. Only the last apartment's answer may show
    let cancelled = false;
    setLoaded(null);
    setError(null);

    Promise.all([listVehicles(propertyId, apartmentId), listResidents(propertyId, apartmentId)])
      .then(([vehicles, residents]) => { if (!cancelled) setLoaded({ vehicles, residents }); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load this apartment"); });

    return () => { cancelled = true; };
  }, [propertyId, apartmentId]);

  const movedOut = apartment.status === 'MOVED_OUT';
  const parking = apartment.activeAuthorizations ?? [];

  return (
    <Stack spacing={2.75}>
      {onBack && <Button variant="text" onClick={onBack} sx={{ alignSelf: 'flex-start', px: 0 }}>Back to apartments</Button>}

      <Stack direction="row" spacing={1.5} sx={{ alignItems: 'center' }}>
        <Typography variant="h1">Unit {apartment.unitNumber}</Typography>
        {movedOut && <StatusFlag flag="movedOut" />}
      </Stack>

      {error && <FormError message={error} />}
      {!loaded && !error && <CircularProgress size={28} />}

      {loaded && (
        <>
          <Section title="Cars" note={`${loaded.vehicles.length} of ${apartment.maxVehicles ?? 0} allowed`}>
            {loaded.vehicles.length === 0 && <EmptyBox>No cars registered.</EmptyBox>}
            {loaded.vehicles.map((vehicle) => (
              <Card key={vehicle.id} plate title={vehicle.plate ?? ''}
                    subtitle={`${describeCar(vehicle)}${vehicle.color ? `, ${vehicle.color.toLowerCase()}` : ''}`} />
            ))}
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

          <Section title="Residents" note={`${loaded.residents.length} ${loaded.residents.length === 1 ? 'account' : 'accounts'}`}>
            {loaded.residents.length === 0 && <EmptyBox>No resident accounts.</EmptyBox>}
            {loaded.residents.map((resident) => (
              <Card key={resident.id} title={resident.email ?? ''} subtitle={residentState(resident)} />
            ))}
          </Section>
        </>
      )}
    </Stack>
  );
}