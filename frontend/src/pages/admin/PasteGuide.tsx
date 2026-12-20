import { Box, Button, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';

export type GuideColumn = {
  name: string;
  rule: string;
  example: string;
};

type Props = {
  columns: GuideColumn[];
  templateFile: string;
};

// Builds a CSV with only the header row and hands it to the browser as a download. No example rows on purpose:
// a forgotten example row would be created as a real apartment or account
function downloadTemplate(fileName: string, columns: GuideColumn[]) {
  // \uFEFF tells Excel the file is UTF-8, so names like "Muñoz" open right
  const csv = '\uFEFF' + columns.map((column) => column.name).join(',') + '\r\n';
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(url);
}

// The top of both paste dialogs: which columns, in which order, what goes in each, and a file with those columns
export function PasteGuide({ columns, templateFile }: Props) {
  return (
    <Stack spacing={1}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1, flexWrap: 'wrap' }}>
        <Typography variant="body2" color="text.secondary" sx={{ maxWidth: 460 }}>
          Fill the template in Excel or Google Sheets, one row each, then copy the rows and paste them below.
          The header row can come along.
        </Typography>
        <Button variant="outlined" onClick={() => downloadTemplate(templateFile, columns)}>Download template</Button>
      </Stack>
      <Box sx={{ border: 1, borderColor: 'divider', borderRadius: 1, overflowX: 'auto' }}>
        <Table size="small">
          <TableHead>
            <TableRow>
              <TableCell>Column</TableCell>
              <TableCell>What to write</TableCell>
              <TableCell>Example</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {columns.map((column) => (
              <TableRow key={column.name}>
                <TableCell sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{column.name}</TableCell>
                <TableCell>{column.rule}</TableCell>
                <TableCell sx={{ whiteSpace: 'nowrap', color: 'text.secondary' }}>{column.example}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Box>
    </Stack>
  );
}