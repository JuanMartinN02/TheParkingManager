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

// Phones never need more: about 3x a phone screen, enough to read spot numbers zoomed in
const MAX_MAP_SIDE = 3000;

// The file to upload, a temporary address the browser gives it for the preview, and its size before shrinking
type Picked = { file: File; url: string; shrunkFrom: number | null };

function megabytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function toBlob(canvas: HTMLCanvasElement, type: string, quality?: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

// Big PowerPoint exports are redrawn smaller here, so nobody has to resize maps by hand.
// A file this can't read goes through unchanged, and the checks before uploading stop it
async function shrink(file: File): Promise<File> {
  if (file.type !== 'image/png' && file.type !== 'image/jpeg') return file;
  const image = await createImageBitmap(file);
  const scale = Math.min(1, MAX_MAP_SIDE / Math.max(image.width, image.height));
  if (scale === 1 && file.size <= MAX_MAP_BYTES) {
    image.close();
    return file;
  }

  const canvas = document.createElement('canvas');
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext('2d')!;
  context.imageSmoothingQuality = 'high';
  // JPEG has no transparency: see-through parts would turn black without a white background
  context.fillStyle = '#FFFFFF';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();

  // PNG keeps text and lines sharp. A very detailed map can still be too big as PNG: then JPEG
  const png = await toBlob(canvas, 'image/png');
  const blob = png && png.size <= MAX_MAP_BYTES ? png : await toBlob(canvas, 'image/jpeg', 0.9);
  if (!blob) return file;
  const extension = blob.type === 'image/png' ? '.png' : '.jpg';
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + extension, { type: blob.type });
}

// Super admins only. Shows the current map, and a picked file before it's uploaded, so a wrong export is caught here
export function PropertyMapDialog({ property, onSaved, onRemove, onClose }: Props) {
  const [picked, setPicked] = useState<Picked | null>(null);
  const [preparing, setPreparing] = useState(false);
  const current = mapUrl(property);
  const file = picked?.file;

  // Frees the temporary address when another file is picked or the dialog closes
  useEffect(() => () => { if (picked) URL.revokeObjectURL(picked.url); }, [picked]);

  async function pick(chosen: File) {
    setPreparing(true);
    let ready = chosen;
    try {
      ready = await shrink(chosen);
    } catch {
      // Couldn't redraw it (not really an image, or too big for this device): the checks decide
    }
    setPicked({ file: ready, url: URL.createObjectURL(ready), shrunkFrom: ready === chosen ? null : chosen.size });
    setPreparing(false);
  }

  async function submit() {
    if (preparing) throw new ApiError(400, 'The image is still being prepared. Try again in a moment');
    if (!file) throw new ApiError(400, 'Choose a PNG or JPG image first');
    // Same checks as the server, so a wrong file is stopped before a slow upload
    if (file.type !== 'image/png' && file.type !== 'image/jpeg') throw new ApiError(400, 'The map must be a PNG or JPG image');
    if (file.size > MAX_MAP_BYTES) throw new ApiError(400, `The map is ${megabytes(file.size)}. The limit is 5 MB`);
    onSaved(await uploadMap(property.id!, file));
  }

  const shown = picked?.url ?? current;

  function describe(): string {
    if (preparing) return 'Preparing the image…';
    if (file && picked) {
      const shrunk = picked.shrunkFrom ? ` (made smaller from ${megabytes(picked.shrunkFrom)} so it loads fast on phones)` : '';
      return `New map: ${file.name}, ${megabytes(file.size)}${shrunk}. Drivers and residents see it after you upload it.`;
    }
    if (current) return `Current map, uploaded ${formatDateTime(property.mapUploadedAt!)}.`;
    return 'Export the map from PowerPoint as a PNG (File, Save As, PNG). Big files are made smaller automatically.';
  }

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
      <Typography variant="body2" color="text.secondary">{describe()}</Typography>
      <Stack direction="row" spacing={1}>
        <Button variant="outlined" component="label" disabled={preparing}>
          {file ? 'Choose another' : 'Choose image'}
          {/* Cancelling the file window picks nothing: the last choice stays */}
          <input hidden type="file" accept="image/png,image/jpeg"
                 onChange={(e) => { const chosen = e.target.files?.[0]; if (chosen) void pick(chosen); }} />
        </Button>
        {current && !file && <Button color="error" onClick={onRemove}>Remove map</Button>}
      </Stack>
    </ActionDialog>
  );
}