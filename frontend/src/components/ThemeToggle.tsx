import { IconButton, Tooltip } from '@mui/material';
import { useColorScheme } from '@mui/material/styles';
import { MoonIcon, SunIcon } from './icons';

// The light/dark switch. MUI starts from the device's setting and remembers the choice on this device
export function ThemeToggle() {
  const { mode, systemMode, setMode } = useColorScheme();

  // mode is unknown on the very first render, so nothing shows for that instant
  if (!mode) return null;

  // "system" means follow the device, so the device's choice is what's on screen
  const current = mode === 'system' ? systemMode : mode;
  const next = current === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${next} mode`;

  return (
    <Tooltip title={label}>
      <IconButton color="inherit" onClick={() => setMode(next)} aria-label={label}>
        {current === 'dark' ? <SunIcon /> : <MoonIcon />}
      </IconButton>
    </Tooltip>
  );
}