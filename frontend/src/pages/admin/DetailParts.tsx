import type { ReactNode } from 'react';
import { Box, Stack, Typography } from '@mui/material';
import { WarningIcon } from '../../components/icons';
import { fonts, tokens } from '../../theme/theme';

// Small building blocks shared by the apartment detail and its parking section

export function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <Box>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', mb: 1 }}>
        <Typography variant="h2">{title}</Typography>
        {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
      </Stack>
      <Stack spacing={0.75}>{children}</Stack>
    </Box>
  );
}

type CardProps = {
  title: string;
  subtitle?: string;
  // Plate style for cars
  plate?: boolean;
  // Grey title for things that don't count today (expired parking, deactivated accounts)
  muted?: boolean;
  // A problem someone has to act on, in red under the subtitle
  alert?: string;
  action?: ReactNode;
};

export function Card({ title, subtitle, plate = false, muted = false, alert, action }: CardProps) {
  const titleStyle = plate
    ? { fontFamily: fonts.display, fontWeight: 600, fontSize: 20, letterSpacing: '0.03em', lineHeight: 1.1 }
    : { fontWeight: 500 };
  return (
    <Stack direction="row" sx={{ bgcolor: 'background.paper', borderRadius: 1, px: 1.75, py: 1.5, alignItems: 'center', gap: 1 }}>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography sx={{ ...titleStyle, color: muted ? 'text.secondary' : 'text.primary' }}>{title}</Typography>
        {subtitle && <Typography variant="body2" color="text.secondary">{subtitle}</Typography>}
        {alert && (
          <Stack direction="row" sx={{ alignItems: 'center', gap: 0.75, mt: 0.5 }}>
            <WarningIcon size={16} color={tokens.stopText} markColor={tokens.night} />
            <Typography variant="body2" sx={{ color: tokens.stopText, fontWeight: 600 }}>{alert}</Typography>
          </Stack>
        )}
      </Box>
      {action}
    </Stack>
  );
}

export function EmptyBox({ children }: { children: ReactNode }) {
  return (
    <Box sx={{ border: `2px dashed ${tokens.line}`, borderRadius: 1, p: 1.75, color: 'text.secondary', fontSize: 15 }}>
      {children}
    </Box>
  );
}