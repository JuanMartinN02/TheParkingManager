import { Box, Table, TableBody, TableCell, TableHead, TableRow } from '@mui/material';
import { tokens } from '../../theme/theme';

export type PreviewLine = {
  line: number;
  cells: string[];
  note: string;
  tone: 'ready' | 'skipped' | 'problem';
};

const toneColor = { ready: tokens.okText, skipped: tokens.muted, problem: tokens.stopText } as const;

// The table under a paste box: every pasted row with what will happen to it
export function PastePreview({ headers, lines }: { headers: string[]; lines: PreviewLine[] }) {
  return (
    // Its own scroll, so a 300 row paste doesn't push the buttons off the screen
    <Box sx={{ maxHeight: 320, overflow: 'auto', border: `1px solid ${tokens.line}`, borderRadius: 1 }}>
      <Table size="small" stickyHeader>
        <TableHead>
          <TableRow>
            <TableCell>Line</TableCell>
            {headers.map((header) => <TableCell key={header}>{header}</TableCell>)}
            <TableCell>Check</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {lines.map((row) => (
            <TableRow key={row.line}>
              <TableCell sx={{ color: 'text.secondary' }}>{row.line}</TableCell>
              {row.cells.map((cell, index) => <TableCell key={headers[index]}>{cell}</TableCell>)}
              <TableCell sx={{ color: toneColor[row.tone], fontWeight: row.tone === 'problem' ? 600 : 400 }}>{row.note}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}