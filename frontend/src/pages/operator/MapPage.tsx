import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Box, Button, CircularProgress, Stack, Typography } from '@mui/material';
import { mapUrl } from '../../api/properties';
import { useProperty } from '../../auth/PropertyContext';
import { useSession } from '../../auth/SessionContext';
import { FormError } from '../../components/FormError';
import { MapViewer } from '../../components/MapViewer';
import { formatDateTime } from '../../format';

// The property's parking map, for everyone in the property
export function MapPage() {
  const { me } = useSession();
  const { property, loading, error } = useProperty();
  const navigate = useNavigate();
  // Remembers WHICH address failed, so switching property tries again without extra code
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (loading) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (!property) return <FormError message={error ?? 'There is no property to show.'} />;

  const url = mapUrl(property);
  // Residents have no links in the bar, so they get a way back to their screen
  const back = me?.role === 'RESIDENT' && (
    <Button variant="outlined" onClick={() => navigate('/me')} sx={{ minHeight: 48 }}>Back</Button>
  );

  if (!url) {
    return (
      <Box>
        <Typography variant="h1">Map</Typography>
        <Typography color="text.secondary" sx={{ mt: 1, mb: 2 }}>
          {property.name} has no map yet.
          {me?.role === 'SUPER_ADMIN' && ' Upload one in Properties.'}
        </Typography>
        {back}
      </Box>
    );
  }

  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography variant="h1">Map</Typography>
        {back}
      </Stack>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 1.5 }}>
        Drag to move. Pinch, scroll or use + and − to zoom. Updated {formatDateTime(property.mapUploadedAt!)}.
      </Typography>
      {failedUrl === url ? (
        <FormError message="Can't load the map. Check your connection and try again." />
      ) : (
        // key: a new map or another property starts fresh, fitted to the screen
        <MapViewer key={url} src={url} alt={`Parking map of ${property.name}`} onError={() => setFailedUrl(url)} />
      )}
    </Box>
  );
}