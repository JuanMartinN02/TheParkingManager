import { useMemo, useState } from 'react';
import {
  Alert, Box, Button, CircularProgress, Snackbar, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography,
} from '@mui/material';
import { createProperty, updateProperty, type Property } from '../../api/properties';
import { useProperty } from '../../auth/PropertyContext';
import { FormError } from '../../components/FormError';
import { naturalOrder } from './apartmentRows';
import { PropertyFormDialog } from './PropertyFormDialog';

// "new" = the add dialog, a property = its edit dialog
type DialogState = 'new' | Property | null;

// Super admins only. Uses the same list as the property picker, so a saved change shows up in both
export function PropertiesPage() {
  const { properties, loading, error, reloadProperties } = useProperty();
  const [dialog, setDialog] = useState<DialogState>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const sorted = useMemo(() => [...properties].sort((a, b) => naturalOrder.compare(a.name ?? '', b.name ?? '')), [properties]);

  // A reload after a save keeps the old list on screen instead of flashing a spinner
  if (loading && properties.length === 0) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (error) return <FormError message={error} />;

  function saved(property: Property, verb: string) {
    setDialog(null);
    reloadProperties();
    setNotice(`${property.name} ${verb}.`);
  }

  return (
    <Box sx={{ maxWidth: 900 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography variant="h1">Properties</Typography>
        <Button variant="contained" onClick={() => setDialog('new')}>Add property</Button>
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
              <TableCell align="right">Permit spots</TableCell>
              <TableCell align="right">Visitor pass</TableCell>
              <TableCell />
            </TableRow>
          </TableHead>
          <TableBody>
            {sorted.map((property) => (
              <TableRow key={property.id}>
                <TableCell sx={{ fontWeight: 600 }}>{property.name}</TableCell>
                <TableCell align="right">{property.visitorSpotCapacity}</TableCell>
                <TableCell align="right">{property.permitSpotCapacity}</TableCell>
                <TableCell align="right">{property.visitorPassDurationHours} h</TableCell>
                <TableCell align="right">
                  <Button size="small" onClick={() => setDialog(property)}>Edit</Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}

      {dialog === 'new' && (
        <PropertyFormDialog onSave={createProperty} onClose={() => setDialog(null)}
                            onSaved={(property) => saved(property, 'created')} />
      )}

      {dialog && dialog !== 'new' && (
        <PropertyFormDialog property={dialog} onSave={(input) => updateProperty(dialog.id!, input)} onClose={() => setDialog(null)}
                            onSaved={(property) => saved(property, 'saved')} />
      )}

      <Snackbar open={notice !== null} autoHideDuration={6000} onClose={() => setNotice(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setNotice(null)}>{notice}</Alert>
      </Snackbar>
    </Box>
  );
}