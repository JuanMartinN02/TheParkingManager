import { useMemo, useState } from 'react';
import { TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import type { ApartmentInput } from '../../api/apartments';
import { ActionDialog } from '../../components/ActionDialog';
import { parsePastedRows } from '../../paste';
import { MAX_APARTMENTS, previewApartments, serverRowErrors } from './bulkRows';
import { PasteGuide, type GuideColumn } from './PasteGuide';
import { PastePreview, type PreviewLine } from './PastePreview';

// Same order as the columns are read in previewApartments
const COLUMNS: GuideColumn[] = [
  { name: 'Unit', rule: 'Required. As written on the door', example: '301' },
  { name: 'Cars allowed', rule: 'Whole number. Empty = 1', example: '2' },
  { name: 'Visitor passes allowed', rule: 'Whole number. Empty = 1', example: '1' },
];

type Props = {
  existingUnits: Set<string>;
  onSave: (apartments: ApartmentInput[]) => Promise<unknown>;
  onSaved: (created: number, skipped: number) => void;
  onClose: () => void;
};

export function PasteApartmentsDialog({ existingUnits, onSave, onSaved, onClose }: Props) {
  const [text, setText] = useState('');
  // The backend's row errors point at what was sent, so they only apply while the box still holds it
  const [sentText, setSentText] = useState<string | null>(null);

  const rows = useMemo(() => previewApartments(parsePastedRows(text), existingUnits), [text, existingUnits]);
  const toCreate = rows.filter((row) => row.problem === null && !row.exists);
  const skipped = rows.filter((row) => row.exists).length;
  const hasProblems = rows.some((row) => row.problem !== null);
  const tooMany = toCreate.length > MAX_APARTMENTS;

  async function submit() {
    // Nothing goes to the server while the preview shows a problem: what's created is exactly what was shown
    if (hasProblems) throw new ApiError(400, 'Fix the rows marked in red first', {});
    if (tooMany) throw new ApiError(400, `That's more than ${MAX_APARTMENTS} apartments at once. Split the list`, {});
    if (toCreate.length === 0) throw new ApiError(400, 'There are no new apartments to create', {});
    setSentText(text);
    await onSave(toCreate.map(({ unitNumber, maxVehicles, maxVisitorPasses }) => ({ unitNumber, maxVehicles, maxVisitorPasses })));
    onSaved(toCreate.length, skipped);
  }

  return (
    <ActionDialog wide title="Paste apartments" onSubmit={submit} onClose={onClose}
                  submitLabel={toCreate.length > 0 ? `Create ${toCreate.length} apartments` : 'Create apartments'}>
      {(errors) => {
        const fromServer = text === sentText ? serverRowErrors(errors) : new Map<number, string>();
        const serverByLine = new Map(toCreate.flatMap((row, index) =>
          fromServer.has(index) ? [[row.line, fromServer.get(index)!] as const] : []));

        const lines: PreviewLine[] = rows.map((row) => {
          const problem = row.problem ?? serverByLine.get(row.line) ?? null;
          return {
            line: row.line,
            cells: [row.unitNumber, String(row.maxVehicles), String(row.maxVisitorPasses)],
            note: problem ?? (row.exists ? 'Already exists, skipped' : 'New'),
            tone: problem ? 'problem' : row.exists ? 'skipped' : 'ready',
          };
        });

        return (
          <>
            <PasteGuide columns={COLUMNS} templateFile="apartments-template.csv" />
            <TextField label="Rows from your spreadsheet" value={text} onChange={(e) => setText(e.target.value)}
                       multiline minRows={4} maxRows={8} autoFocus placeholder={'301    2    1\n302    1    1'} />
            {lines.length > 0 && <PastePreview headers={['Unit', 'Cars', 'Visitors']} lines={lines} />}
            {skipped > 0 && (
              <Typography variant="body2" color="text.secondary">{skipped} already exist and won't be changed.</Typography>
            )}
          </>
        );
      }}
    </ActionDialog>
  );
}