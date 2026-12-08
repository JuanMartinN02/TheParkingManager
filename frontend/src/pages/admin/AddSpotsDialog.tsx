import { useMemo, useState } from 'react';
import { Box, TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import { ActionDialog } from '../../components/ActionDialog';
import { tokens } from '../../theme/theme';
import { buildPreview, MAX_SPOTS } from './spotLabels';

type Props = {
  existingLabels: Set<string>;
  onSave: (labels: string[]) => Promise<unknown>;
  onSaved: (count: number) => void;
  onClose: () => void;
};

// A long list reads better as its first and last few: "1, 2, 3 … 199, 200"
function shortList(labels: string[]): string {
  return labels.length <= 12 ? labels.join(', ') : `${labels.slice(0, 6).join(', ')} … ${labels.slice(-3).join(', ')}`;
}

export function AddSpotsDialog({ existingLabels, onSave, onSaved, onClose }: Props) {
  const [text, setText] = useState('');
  // Recomputed only when the text changes; 1,000 labels is nothing, but typing shouldn't redo it for no reason
  const preview = useMemo(() => buildPreview(text, existingLabels), [text, existingLabels]);
  const tooMany = preview.toCreate.length > MAX_SPOTS;

  async function submit() {
    // Nothing goes to the server while the preview shows a problem: what's created is exactly what was shown
    if (preview.problems.length > 0 || tooMany) {
      throw new ApiError(400, 'Fix the problems shown under the box first', {});
    }
    if (preview.toCreate.length === 0) {
      throw new ApiError(400, 'There are no new spots to create', {});
    }
    await onSave(preview.toCreate);
    onSaved(preview.toCreate.length);
  }

  return (
    <ActionDialog title="Add spots" submitLabel={preview.toCreate.length > 0 ? `Create ${preview.toCreate.length} spots` : 'Create spots'}
                  onSubmit={submit} onClose={onClose}>
      <TextField label="Spots" value={text} onChange={(e) => setText(e.target.value)} multiline minRows={4} maxRows={10} autoFocus
                 placeholder={'1-200, A100-A150, B100-B150\nor paste a column from Excel'}
                 helperText="Ranges or single spots, separated by commas or new lines. Spots that already exist are skipped." />

      {text.trim() !== '' && (
        <Box sx={{ bgcolor: tokens.panel2, borderRadius: 1, p: 1.5, display: 'grid', gap: 0.75 }} aria-live="polite">
          <Typography sx={{ fontWeight: 600 }}>
            {preview.toCreate.length === 0 ? 'No new spots' : `New: ${preview.toCreate.length}`}
          </Typography>
          {preview.toCreate.length > 0 && <Typography variant="body2">{shortList(preview.toCreate)}</Typography>}
          {preview.existing.length > 0 && (
            <Typography variant="body2" color="text.secondary">
              Already exist, skipped ({preview.existing.length}): {shortList(preview.existing)}
            </Typography>
          )}
          {tooMany && <Typography variant="body2" color="error">That's more than {MAX_SPOTS} at once. Split it in two.</Typography>}
          {preview.problems.map((problem) => <Typography key={problem} variant="body2" color="error">{problem}</Typography>)}
        </Box>
      )}
    </ActionDialog>
  );
}