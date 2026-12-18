import { useState } from 'react';
import { Box, CircularProgress, Typography } from '@mui/material';
import { mapUrl } from '../../api/properties';
import { useProperty } from '../../auth/PropertyContext';
import { useSession } from '../../auth/SessionContext';
import { FormError } from '../../components/FormError';
import { formatDateTime } from '../../format';

// The property's parking map for drivers and admins. The whole map fits on screen; a tap opens the image alone,
// where the phone's own pinch-zoom works
export function MapPage() {
  const { me } = useSession();
  const { property, loading, error } = useProperty();
  // Remembers WHICH address failed, so switching property tries again without extra code
  const [failedUrl, setFailedUrl] = useState<string | null>(null);

  if (loading) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (!property) return <FormError message={error ?? 'There is no property to show.'} />;

  const url = mapUrl(property);

  if (!url) {
    return (
      <Box>
        <Typography variant="h1">Map</Typography>
        <Typography color="text.secondary" sx={{ mt: 1 }}>
          {property.name} has no map yet.{' '}
          {me?.role === 'SUPER_ADMIN' ? 'Upload one in Properties.' : 'ESW adds it.'}
        </Typography>
      </Box>
    );
  }

  return (
    <Box>
      <Typography variant="h1">Map</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        Updated {formatDateTime(property.mapUploadedAt!)}. Tap the map to open it full size. On a phone, turn it sideways for a wide map.
      </Typography>
      {failedUrl === url ? (
        <FormError message="Can't load the map. Check your connection and try again." />
      ) : (
        <a href={url} target="_blank" rel="noopener">
          <Box component="img" src={url} alt={`Parking map of ${property.name}`} onError={() => setFailedUrl(url)}
               sx={{ display: 'block', width: '100%', maxHeight: 'calc(100vh - 200px)', objectFit: 'contain', objectPosition: 'left top' }} />
        </a>
      )}
    </Box>
  );
}