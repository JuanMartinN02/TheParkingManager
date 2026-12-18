import { useEffect, useState } from 'react';
import { Box, Button, Stack, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import { MAX_MAP_BYTES, mapUrl, uploadMap, type Property } from '../../api/properties';
import { ActionDialog } from '../../components/ActionDialog';
import { formatDateTime } from '../../format';

type Props = {
  property: Property;
  onSaved: (saved: Property) => void;
  onRemove: () => void;
  onClose: () => void;
};

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

// Super admins only. Shows the current map, and a picked file before it's uploaded, so a wrong export is caught here
export function PropertyMapDialog({ property, onSaved, onRemove, onClose }: Props) {
  // The picked file and a temporary address the browser gives it, for the preview
  const [picked, setPicked] = useState<{ file: File; url: string } | null>(null);
  const current = mapUrl(property);
  const file = picked?.file;

  // Frees the temporary address when another file is picked or the dialog closes
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);

  async function submit() {
    if (!file) throw new ApiError(400, 'Choose a PNG or JPG image first');
    // Same checks as the server, so a wrong file is stopped before a slow upload
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') throw new ApiError(400, 'The map must be a PNG or JPG image');
    if (file.size > MAX_MAP_BYTES) throw new ApiError(400, `The map is ${megabytes(file.size)}. The limit is 5 MB`);
    onSaved(await uploadMap(property.id!, file));
  }

  const shown = picked?.url ?? current;

  return (
    <ActionDialog title={`Map of ${property.name}`} submitLabel={current ? 'Replace map' : 'Upload map'} wide
                  onSubmit={submit} onClose={onClose}>
      <Box sx={{ bgcolor: 'action.hover', borderRadius: 1, p: 1 }}>
        {shown ? (
          <Box component="img" src={shown} alt={`Map of ${property.name}`}
               sx={{ display: 'block', mx: 'auto', maxWidth: '100%', maxHeight: 340, objectFit: 'contain' }} />
        ) : (
          <Typography color="text.secondary" sx={{ py: 5, textAlign: 'center' }}>No map yet.</Typography>
        )}
      </Box>
      <Typography variant="body2" color="text.secondary">
        {file
          ? `New map: ${file.name}, ${megabytes(file.size)}. Drivers and residents see it after you upload it.`
          : current
            ? `Current map, uploaded ${formatDateTime(property.mapUploadedAt!)}.`
            : 'Export the map from PowerPoint as a PNG (File, Save As, PNG). Up to 5 MB.'}
      </Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" component="label">
          {file ? 'Choose another' : 'Choose image'}
          {/* Cancelling the file window picks nothing: the last choice stays */}
          <input hidden type="file" accept="image/png,image/jpeg"
                 onChange={(e) => { const chosen = e.target.files?.[0]; if (chosen) setPicked({ file: chosen, url: URL.createObjectURL(chosen) }); }} />
        </Button>
        {current && !file && <Button color="error" onClick={onRemove}>Remove map</Button>}
      </Stack>
    </ActionDialog>
  );
}