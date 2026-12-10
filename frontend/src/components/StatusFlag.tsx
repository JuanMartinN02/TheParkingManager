import { Box } from '@mui/material';
import { tokens } from '../theme/theme';
import { WarningIcon } from './icons';

export type Flag = 'active' | 'noPermit' | 'movedOut';

const looks: Record<Flag, { label: string; color: string }> = {
  active: { label: 'Active', color: tokens.okText },
  noPermit: { label: 'No permit', color: tokens.hazardText },
  movedOut: { label: 'Moved out', color: tokens.muted },
};

// A status always has words, and the warning also has an icon: color alone never carries the meaning
export function StatusFlag({ flag, label }: { flag: Flag; label?: string }) {
  const look = looks[flag];
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.75, fontWeight: 600, fontSize: 14, color: look.color, whiteSpace: 'nowrap' }}>
      {flag === 'noPermit' && <WarningIcon size={16} color={tokens.hazardText} markColor={tokens.night} />}
      {label ?? look.label}
    </Box>
  );
}