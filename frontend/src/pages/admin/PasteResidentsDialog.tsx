import { useMemo, useState } from 'react';
import { TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import type { ApartmentOverview } from '../../api/apartments';
import type { ResidentRowInput } from '../../api/users';
import { ActionDialog } from '../../components/ActionDialog';
import { parsePastedRows } from '../../paste';
import { MAX_RESIDENTS, previewResidents, serverRowErrors } from './bulkRows';
import { PasteGuide, type GuideColumn } from './PasteGuide';
import { PastePreview, type PreviewLine } from './PastePreview';

// Same order as the columns are read in previewResidents
const COLUMNS: GuideColumn[] = [
  { name: 'Unit', rule: 'Required. Must already exist in this property', example: '301' },
  { name: 'Name', rule: 'Required', example: 'Ana Lopez' },
  { name: 'Email', rule: 'Required. One account per email: their sign-in details go here', example: 'ana@example.com' },
  { name: 'Phone', rule: 'Optional. 10 digits, any format', example: '(713) 555-0141' },
];

type Props = {
  apartmentsByUnit: Map<string, ApartmentOverview>;
  onSave: (residents: ResidentRowInput[]) => Promise<unknown>;
  onSaved: (created: number) => void;
  onClose: () => void;
};

export function PasteResidentsDialog({ apartmentsByUnit, onSave, onSaved, onClose }: Props) {
  const [text, setText] = useState('');
  const [sentText, setSentText] = useState<string | null>(null);

  const rows = useMemo(() => previewResidents(parsePastedRows(text), apartmentsByUnit), [text, apartmentsByUnit]);
  const hasProblems = rows.some((row) => row.problem !== null);
  const tooMany = rows.length > MAX_RESIDENTS;

  async function submit() {
    if (hasProblems) throw new ApiError(400, 'Fix the rows marked in red first', {});
    if (tooMany) throw new ApiError(400, `That's more than ${MAX_RESIDENTS} residents at once. Paste them in smaller batches`, {});
    if (rows.length === 0) throw new ApiError(400, 'Paste at least one resident', {});
    setSentText(text);
    // Every row is sent, in order, so the backend's "residents[3]" is rows[3]
    await onSave(rows.map(({ unitNumber, name, email, phone }) => ({ unitNumber, name, email, phone: phone || undefined })));
    onSaved(rows.length);
  }

  return (
    <ActionDialog wide title="Paste residents" onSubmit={submit} onClose={onClose}
                  submitLabel={rows.length > 0 ? `Create ${rows.length} residents` : 'Create residents'}>
      {(errors) => {
        const fromServer = text === sentText ? serverRowErrors(errors) : new Map<number, string>();
        const lines: PreviewLine[] = rows.map((row, index) => {
          const problem = row.problem ?? fromServer.get(index) ?? null;
          return {
            line: row.line,
            cells: [row.unitNumber, row.name, row.email, row.phone],
            note: problem ?? 'Ready',
            tone: problem ? 'problem' : 'ready',
          };
        });

        return (
          <>
            <PasteGuide columns={COLUMNS} templateFile="residents-template.csv" />
            <TextField label="Rows from your spreadsheet" value={text} onChange={(e) => setText(e.target.value)}
                       multiline minRows={4} maxRows={8} autoFocus placeholder={'301    Ana Lopez    ana@example.com    (713) 555-0141'} />
            {lines.length > 0 && <PastePreview headers={['Unit', 'Name', 'Email', 'Phone']} lines={lines} />}
            {tooMany && (
              <Typography variant="body2" color="error">That's more than {MAX_RESIDENTS}. Paste them in smaller batches.</Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              Each resident gets an email with their sign-in details. Creating accounts takes a few seconds per 100:
              passwords are protected on purpose.
            </Typography>
          </>
        );
      }}
    </ActionDialog>
  );
}