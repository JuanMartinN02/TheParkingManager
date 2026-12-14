import { useState, type FormEvent, type ReactNode } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack } from '@mui/material';
import { ApiError } from '../api/client';
import { FormError } from './FormError';

export type FieldErrors = Record<string, string>;

type Props = {
  title: string;
  submitLabel: string;
  // Red button for actions that remove something
  destructive?: boolean;
  // Room for a preview table (the paste dialogs)
  wide?: boolean;
  // Runs the action. If it throws, the dialog stays open and shows why
  onSubmit: () => Promise<void>;
  onClose: () => void;
  // Forms pass a function, so they can show the backend's message under each field
  children?: ReactNode | ((fieldErrors: FieldErrors) => ReactNode);
};

// One shell for every form and "are you sure?" in the admin screens: same buttons, same error handling
export function ActionDialog({ title, submitLabel, destructive = false, wide = false, onSubmit, onClose, children }: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function handleSubmit(event: FormEvent) {
    // A <form> lets Enter submit, but the browser must not reload the page
    event.preventDefault();
    setBusy(true);
    setError(null);
    setFieldErrors({});
    try {
      await onSubmit();
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrors);
      } else {
        setError('Something went wrong. Try again');
      }
      setBusy(false);
    }
  }

  return (
    // No closing by clicking outside while the request runs: the admin must see how it ended
    <Dialog open onClose={busy ? undefined : onClose} fullWidth maxWidth={wide ? 'md' : 'xs'}>
      <form onSubmit={handleSubmit} noValidate>
        <DialogTitle>{title}</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ pt: 0.5 }}>
            <FormError message={error} />
            {typeof children === 'function' ? children(fieldErrors) : children}
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={busy}>Cancel</Button>
          <Button type="submit" variant="contained" color={destructive ? 'error' : 'primary'} disabled={busy}>
            {submitLabel}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}