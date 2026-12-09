import { MenuItem, Stack, Table, TableBody, TableCell, TableHead, TableRow, TextField, Typography, Button} from '@mui/material';
import type { ApartmentOverview } from '../../api/apartments';
import { StatusFlag } from '../../components/StatusFlag';
import { fonts, tokens } from '../../theme/theme';
import { describeParking, flagFor, type ApartmentFilter } from './apartmentRows';

type Props = {
  rows: ApartmentOverview[];
  totalCount: number;
  selectedId: string | null;
  onSelect: (id: string) => void;
  search: string;
  onSearchChange: (value: string) => void;
  filter: ApartmentFilter;
  onFilterChange: (value: ApartmentFilter) => void;
  onAdd: () => void;
  onPasteApartments: () => void;
  onPasteResidents: () => void;
};

function parkingText(row: ApartmentOverview): string[] {
  if (row.status === 'MOVED_OUT') return ['None'];
  const parking = row.activeAuthorizations ?? [];
  return parking.length === 0 ? ['Nothing active'] : parking.map(describeParking);
}

export function ApartmentList({
  rows, totalCount, selectedId, onSelect, search, onSearchChange, filter, onFilterChange, onAdd, onPasteApartments, onPasteResidents,
}: Props) {
  return (
    <>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="h1">Apartments</Typography>
        <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
          <Button variant="outlined" onClick={onPasteApartments}>Paste apartments</Button>
          <Button variant="outlined" onClick={onPasteResidents}>Paste residents</Button>
          <Button variant="contained" onClick={onAdd}>Add apartment</Button>
        </Stack>
      </Stack>

      <Stack direction="row" spacing={1.25} sx={{ mt: 2, mb: 1.25 }}>
        <TextField size="small" placeholder="Find a unit" value={search} onChange={(e) => onSearchChange(e.target.value)}
                   slotProps={{ htmlInput: { 'aria-label': 'Find a unit' } }} sx={{ maxWidth: 260, flex: 1 }} />
        <TextField select size="small" value={filter} onChange={(e) => onFilterChange(e.target.value as ApartmentFilter)}
                   slotProps={{ htmlInput: { 'aria-label': 'Show' } }}>
          <MenuItem value="all">All apartments</MenuItem>
          <MenuItem value="noPermit">Without a permit</MenuItem>
          <MenuItem value="movedOut">Moved out</MenuItem>
        </TextField>
      </Stack>

      {totalCount === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 2 }}>This property has no apartments yet.</Typography>
      ) : rows.length === 0 ? (
        <Typography color="text.secondary" sx={{ mt: 2 }}>No apartment matches.</Typography>
      ) : (
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Unit</TableCell>
              <TableCell>Cars</TableCell>
              <TableCell>Parking</TableCell>
              <TableCell>Status</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => {
              const selected = row.id === selectedId;
              return (
                <TableRow
                  key={row.id}
                  hover
                  selected={selected}
                  // Rows are clickable, so they also need to work from the keyboard (Tab, then Enter)
                  tabIndex={0}
                  aria-selected={selected}
                  onClick={() => row.id && onSelect(row.id)}
                  onKeyDown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && row.id) { e.preventDefault(); onSelect(row.id); } }}
                  sx={{
                    cursor: 'pointer',
                    '&.Mui-selected, &.Mui-selected:hover': { bgcolor: tokens.panel },
                    // Blue bar on the left of the selected row, as in the design
                    '&.Mui-selected td:first-of-type': { boxShadow: `inset 4px 0 0 ${tokens.blue}` },
                  }}
                >
                  <TableCell sx={{ fontFamily: fonts.display, fontWeight: 700, fontSize: 22, lineHeight: 1 }}>{row.unitNumber}</TableCell>
                  <TableCell>{row.vehicleCount ?? 0} of {row.maxVehicles ?? 0}</TableCell>
                  <TableCell>{parkingText(row).map((line) => <div key={line}>{line}</div>)}</TableCell>
                  <TableCell><StatusFlag flag={flagFor(row)} /></TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}
    </>
  );
}