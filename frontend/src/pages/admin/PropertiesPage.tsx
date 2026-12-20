import { useEffect, useMemo, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Snackbar, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { createProperty, listSpotCounts, removeMap, updateProperty, type Property, type SpotCounts } from '../../api/properties';
import { useProperty } from '../../auth/PropertyContext';
import { ActionDialog } from '../../components/ActionDialog';
import { FormError } from '../../components/FormError';
import { formatDateTime } from '../../format';
import { naturalOrder } from './apartmentRows';
import { PropertyFormDialog } from './PropertyFormDialog';
import { PropertyMapDialog } from './PropertyMapDialog';

type DialogState =
  | { kind: 'new' }
  | { kind: 'edit'; property: Property }
  | { kind: 'map'; property: Property }
  | { kind: 'removeMap'; property: Property }
  | null;

// "12 spots · 9 assigned". A property with no spots isn't in the counts at all, so missing means 0
function spotsText(count: SpotCounts | undefined): string {
  const spots = count?.spots ?? 0;
  return `${spots} ${spots === 1 ? 'spot' : 'spots'} · ${count?.assigned ?? 0} assigned`;
}

// Super admins only. Uses the same list as the property picker, so a saved change shows up in both
export function PropertiesPage() {
  const { properties, loading, error, reloadProperties } = useProperty();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);
  // null until loaded, so the table doesn't flash "0 spots" first
  const [counts, setCounts] = useState<Map<string, SpotCounts> | null>(null);
  const [countsFailed, setCountsFailed] = useState(false);

  // Counted once when the screen opens: spots change on the Spots screen, not here
  useEffect(() => {
    let cancelled = false;
    listSpotCounts()
      .then((list) => { if (!cancelled) setCounts(new Map(list.map((count) => [count.propertyId!, count]))); })
      // The counts are extra information: if they fail, the rest of the table still works
      .catch(() => { if (!cancelled) setCountsFailed(true); });
    return () => { cancelled = true; };
  }, []);

  const sorted = useMemo(() => [...properties].sort((a, b) => naturalOrder.compare(a.name ?? '', b.name ?? '')), [properties]);

  // A reload after a save keeps the old list on screen instead of flashing a spinner
  if (loading && properties.length === 0) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (error) return <FormError message={error} />;

  function done(message: string) {
    setDialog(null);
    reloadProperties();
    setNotice(message);
  }

  return (
    <Box sx={{ maxWidth: 1000 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography variant="h1">Properties</Typography>
        <Button variant="contained" onClick={() => setDialog({ kind: 'new' })}>Add property</Button>
      </Stack>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        {properties.length} {properties.length === 1 ? 'property' : 'properties'}. Pick one in the bar to manage its apartments and spots.
      </Typography>

      {sorted.length === 0 ? (
        <Typography color="text.secondary">No properties yet. Use "Add property" to create the first one.</Typography>
      ) : (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Property</TableCell>
              <TableCell align="right">Visitor spots</TableCell>
              <TableCell>Spots</TableCell>
              <TableCell align="right">Visitor pass</TableCell>
              <TableCell>Map</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {sorted.map((property) => (
              <TableRow key={property.id}>
                <TableCell sx={{ fontWeight: 600 }}>{property.name}</TableCell>
                <TableCell align="right">{property.visitorSpotCapacity}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap' }}>{countsFailed ? "Can't count" : counts ? spotsText(counts.get(property.id!)) : '…'}</TableCell>
                <TableCell align="right">{property.visitorPassDurationHours} h</TableCell>
                <TableCell sx={{ color: property.mapUploadedAt ? undefined : 'text.secondary' }}>
                  {property.mapUploadedAt ? formatDateTime(property.mapUploadedAt) : 'None'}
                </TableCell>
                <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                  <Button size="small" onClick={() => setDialog({ kind: 'map', property })}>Map</Button>
                  <Button size="small" onClick={() => setDialog({ kind: 'edit', property })}>Edit</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {dialog?.kind === 'new' && (
        <PropertyFormDialog onSave={createProperty} onClose={() => setDialog(null)}
                            onSaved={(property) => done(`${property.name} created.`)} />
      )}

      {dialog?.kind === 'edit' && (
        <PropertyFormDialog property={dialog.property} onSave={(input) => updateProperty(dialog.property.id!, input)}
                            onClose={() => setDialog(null)} onSaved={(property) => done(`${property.name} saved.`)} />
      )}

      {dialog?.kind === 'map' && (
        <PropertyMapDialog property={dialog.property} onClose={() => setDialog(null)}
                           onRemove={() => setDialog({ kind: 'removeMap', property: dialog.property })}
                           onSaved={(property) => done(`Map of ${property.name} uploaded.`)} />
      )}

      {dialog?.kind === 'removeMap' && (
        <ActionDialog title={`Remove the map of ${dialog.property.name}?`} submitLabel="Remove map" destructive
                      onClose={() => setDialog(null)}
                      onSubmit={async () => {
                        await removeMap(dialog.property.id!);
                        done(`Map of ${dialog.property.name} removed.`);
                      }}>
          <Typography>Drivers, admins and residents won't see a map for this property until a new one is uploaded.</Typography>
        </ActionDialog>
      )}

      <Snackbar open={notice !== null} autoHideDuration={6000} onClose={() => setNotice(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setNotice(null)}>{notice}</Alert>
      </Snackbar>
    </Box>
  );
}