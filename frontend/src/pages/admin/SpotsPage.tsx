import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, MenuItem, Snackbar, Stack, Table, TableBody, TableCell, TableHead, TableRow,
  TextField, Typography,
} from '@mui/material';
import { ApiError } from '../../api/client';
import { createSpotsBulk, deleteSpot, getSpotsOverview, type SpotOverview } from '../../api/spots';
import { useProperty } from '../../auth/PropertyContext';
import { ActionDialog } from '../../components/ActionDialog';
import { FormError } from '../../components/FormError';
import { formatDate } from '../../format';
import { fonts } from '../../theme/theme';
import { AddSpotsDialog } from './AddSpotsDialog';
import { naturalOrder } from './apartmentRows';

type SpotFilter = 'all' | 'free' | 'taken';

// Free = no apartment holds it today (validUntil alone can't tell: null also means "no expiry")
const isFree = (spot: SpotOverview) => !spot.apartmentId;

export function SpotsPage() {
  const { property, loading: propertyLoading, error: propertyError } = useProperty();
  const propertyId = property?.id;

  const [spots, setSpots] = useState<SpotOverview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<SpotFilter>('all');
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState<SpotOverview | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => { setSpots(null); }, [propertyId]);

  useEffect(() => {
    if (!propertyId) return;
    let cancelled = false;
    setError(null);
    getSpotsOverview(propertyId)
      // Natural order: B7 before B12, 9 before 10
      .then((list) => { if (!cancelled) setSpots([...list].sort((a, b) => naturalOrder.compare(a.label ?? '', b.label ?? ''))); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load the spots"); });
    return () => { cancelled = true; };
  }, [propertyId, version]);

  const visible = useMemo(() => {
    const term = search.trim().toUpperCase();
    return (spots ?? []).filter((spot) =>
      (filter === 'all' || (filter === 'free') === isFree(spot)) &&
      (term === '' || (spot.label ?? '').includes(term) || (spot.unitNumber ?? '').toUpperCase() === term));
  }, [spots, filter, search]);

  // The dialog's preview marks these as "already exist, skipped"
  const existingLabels = useMemo(() => new Set((spots ?? []).map((spot) => spot.label ?? '')), [spots]);

  if (propertyLoading) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (!propertyId) return <FormError message={propertyError ?? 'There is no property to show.'} />;
  if (error) return <FormError message={error} />;
  if (!spots) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;

  const freeCount = spots.filter(isFree).length;
  const reload = () => setVersion((v) => v + 1);

  return (
    <Box sx={{ maxWidth: 900 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography variant="h1">Spots</Typography>
        <Button variant="contained" onClick={() => setAdding(true)}>Add spots</Button>
      </Stack>
      <Typography color="text.secondary" sx={{ mt: 0.5 }}>
        {spots.length} reserved spots, {freeCount} free. Permit parking has no numbered spots, so it isn't listed here.
      </Typography>

      <Stack direction="row" spacing={1.25} sx={{ mt: 2, mb: 1.25 }}>
        <TextField size="small" placeholder="Find a spot or unit" value={search} onChange={(e) => setSearch(e.target.value)}
                   slotProps={{ htmlInput: { 'aria-label': 'Find a spot or unit' } }} sx={{ maxWidth: 260, flex: 1 }} />
        <TextField select size="small" value={filter} onChange={(e) => setFilter(e.target.value as SpotFilter)}
                   slotProps={{ htmlInput: { 'aria-label': 'Show' } }}>
          <MenuItem value="all">All spots</MenuItem>
          <MenuItem value="free">Free</MenuItem>
          <MenuItem value="taken">Taken</MenuItem>
        </TextField>
      </Stack>

      {spots.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 2 }}>No spots yet. Use "Add spots" to create them, for example 1-200.</Typography>
      ) : visible.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 2 }}>No spot matches.</Typography>
      ) : (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Spot</TableCell>
              <TableCell>Held by</TableCell>
              <TableCell>Until</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {visible.map((spot) => (
              <TableRow key={spot.id}>
                <TableCell sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 20, lineHeight: 1 }}>{spot.label}</TableCell>
                <TableCell sx={{ color: isFree(spot) ? 'text.secondary' : 'text.primary' }}>
                  {isFree(spot) ? 'Free' : `Unit ${spot.unitNumber}`}
                </TableCell>
                <TableCell>{isFree(spot) ? '' : spot.validUntil ? formatDate(spot.validUntil) : 'No expiry'}</TableCell>
                <TableCell align="right">
                  {/* A taken spot can't be deleted (the backend refuses too): free it from the apartment first */}
                  {isFree(spot) && <Button color="error" size="small" onClick={() => setDeleting(spot)}>Delete</Button>}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {adding && (
        <AddSpotsDialog existingLabels={existingLabels} onSave={(labels) => createSpotsBulk(propertyId, labels)}
                        onClose={() => setAdding(false)}
                        onSaved={(count) => { setAdding(false); reload(); setNotice(`${count} spots created.`); }} />
      )}

      {deleting && (
        <ActionDialog title={`Delete spot ${deleting.label}?`} submitLabel="Delete spot" destructive onClose={() => setDeleting(null)}
                      onSubmit={async () => { await deleteSpot(propertyId, deleting.id!); setDeleting(null); reload(); }}>
          <Typography>It's removed from this property, with its old expired assignments. Nobody holds it today.</Typography>
        </ActionDialog>
      )}

      <Snackbar open={notice !== null} autoHideDuration={6000} onClose={() => setNotice(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setNotice(null)}>{notice}</Alert>
      </Snackbar>
    </Box>
  );
}