import { Box, Button, Stack } from '@mui/material';
import { TransformComponent, TransformWrapper } from 'react-zoom-pan-pinch';

type Props = {
  src: string;
  alt: string;
  onError: () => void;
};

const controlStyle = { minWidth: 48, minHeight: 48, fontSize: 22, fontWeight: 700, boxShadow: 3 };

// A map you can move around inside the app: drag to move, pinch or scroll to zoom, double-tap to zoom in.
// It opens with the whole map in view, whatever its shape
export function MapViewer({ src, alt, onError }: Props) {
  return (
    // maxScale 3 = three times the image's real size: past that a 3000 px export only gets blurry
    <TransformWrapper fitOnInit minScale={0.05} maxScale={3} doubleClick={{ step: 0.7 }} wheel={{ step: 0.15 }}>
      {({ zoomIn, zoomOut, fitToView }) => (
        <Box sx={{
          position: 'relative', height: 'calc(100dvh - 190px)', minHeight: 320,
          border: 1, borderColor: 'divider', borderRadius: 1, overflow: 'hidden', bgcolor: 'action.hover',
        }}>
          <TransformComponent wrapperStyle={{ width: '100%', height: '100%' }}>
            {/* draggable false: otherwise the browser drags a copy of the image instead of moving the map */}
            <img src={src} alt={alt} onError={onError} draggable={false} style={{ display: 'block' }} />
          </TransformComponent>
          {/* Big buttons for a thumb, and for people who don't know the gestures */}
          <Stack spacing={1} sx={{ position: 'absolute', right: 12, bottom: 12 }}>
            <Button variant="contained" sx={controlStyle} onClick={() => void zoomIn(0.5)} aria-label="Zoom in">+</Button>
            <Button variant="contained" sx={controlStyle} onClick={() => void zoomOut(0.5)} aria-label="Zoom out">−</Button>
            <Button variant="contained" sx={{ ...controlStyle, fontSize: 15 }} onClick={() => void fitToView()}>Fit</Button>
          </Stack>
        </Box>
      )}
    </TransformWrapper>
  );
}