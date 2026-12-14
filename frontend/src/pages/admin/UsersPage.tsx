import { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Snackbar, Stack, Typography } from '@mui/material';
import type { Role } from '../../api/auth';
import { ApiError } from '../../api/client';
import { activateUser, createUser, deactivateUser, listStaff, sendCredentials, type User } from '../../api/users';
import { useProperty } from '../../auth/PropertyContext';
import { useSession } from '../../auth/SessionContext';
import { ActionDialog } from '../../components/ActionDialog';
import { FormError } from '../../components/FormError';
import { formatPhone } from '../../format';
import { accountState, emailFailed } from './accounts';
import { naturalOrder } from './apartmentRows';
import { Card, EmptyBox, Section } from './DetailParts';
import { UserFormDialog } from './UserFormDialog';

// One section per role, in this order
const SECTIONS: { role: Role; title: string }[] = [
  { role: 'PROPERTY_ADMIN', title: 'Property admins' },
  { role: 'TOWING_OPERATOR', title: 'Tow operators' },
  { role: 'SUPER_ADMIN', title: 'ESW super admins' },
];

// Sending runs in the background on the server, so "Sending…" is re-checked a few times, then left alone
const PENDING_CHECKS = 5;
const PENDING_CHECK_MS = 4000;

type OpenDialog =
  | { kind: 'add' }
  | { kind: 'sendCredentials'; user: User }
  | { kind: 'deactivate'; user: User }
  | null;

const displayName = (user: User) => user.name || user.email || '';

// Super admins only. Staff accounts: residents are managed on their apartment
export function UsersPage() {
  const { me } = useSession();
  const { properties } = useProperty();
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [dialog, setDialog] = useState<OpenDialog>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [version, setVersion] = useState(0);
  const pendingChecksLeft = useRef(PENDING_CHECKS);

  useEffect(() => {
    let cancelled = false;
    setError(null);
    listStaff()
      .then((list) => { if (!cancelled) setUsers([...list].sort((a, b) => naturalOrder.compare(displayName(a), displayName(b)))); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load the users"); });
    return () => { cancelled = true; };
  }, [version]);

  const hasPending = users?.some((user) => user.credentialsStatus === 'PENDING') ?? false;
  useEffect(() => {
    if (!hasPending || pendingChecksLeft.current <= 0) return;
    const timer = setTimeout(() => {
      pendingChecksLeft.current -= 1;
      setVersion((v) => v + 1);
    }, PENDING_CHECK_MS);
    return () => clearTimeout(timer);
  }, [hasPending, users]);

  const propertyNames = useMemo(() => new Map(properties.map((p) => [p.id, p.name])), [properties]);

  if (error) return <FormError message={error} />;
  if (!users) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;

  const reload = () => setVersion((v) => v + 1);

  // Every action ends the same way: close the dialog and reload the list
  function done() {
    setDialog(null);
    reload();
  }

  // A new email is on its way, so the "Sending…" checks start over
  function credentialsQueued() {
    pendingChecksLeft.current = PENDING_CHECKS;
    done();
  }

  // Reactivate has no dialog, so its error shows at the top of the page
  async function reactivate(user: User) {
    setActionError(null);
    try {
      await activateUser(user.id!);
      reload();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : "Couldn't reactivate. Try again");
    }
  }

  function details(user: User): string {
    return [
      user.name ? user.email : null,
      user.propertyId ? propertyNames.get(user.propertyId) : null,
      user.phone ? formatPhone(user.phone) : null,
      accountState(user),
    ].filter(Boolean).join(' · ');
  }

  function actions(user: User) {
    // Your own account has no buttons: the backend refuses deactivating yourself, and a new password goes by email
    if (user.id === me?.id) return null;
    if (!user.active) return <Button onClick={() => void reactivate(user)}>Reactivate</Button>;
    return (
      <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <Button variant={emailFailed(user) ? 'contained' : 'text'} onClick={() => setDialog({ kind: 'sendCredentials', user })}>
          {emailFailed(user) ? 'Send again' : 'Send credentials'}
        </Button>
        <Button color="error" onClick={() => setDialog({ kind: 'deactivate', user })}>Deactivate</Button>
      </Stack>
    );
  }

  return (
    <Box sx={{ maxWidth: 900 }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'center', gap: 1 }}>
        <Typography variant="h1">Users</Typography>
        <Button variant="contained" onClick={() => setDialog({ kind: 'add' })}>Add user</Button>
      </Stack>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
        Staff accounts. Residents are added and managed on their apartment.
      </Typography>

      <FormError message={actionError} />

      <Stack spacing={3}>
        {SECTIONS.map(({ role, title }) => {
          const inSection = users.filter((user) => user.role === role);
          return (
            <Section key={role} title={title} note={`${inSection.length}`}>
              {inSection.length === 0 && <EmptyBox>No {title.toLowerCase()} yet.</EmptyBox>}
              {inSection.map((user) => (
                <Card key={user.id} title={user.id === me?.id ? `${displayName(user)} (you)` : displayName(user)}
                      subtitle={details(user)} muted={!user.active}
                      alert={emailFailed(user) ? 'Credentials email failed' : undefined}
                      action={actions(user)} />
              ))}
            </Section>
          );
        })}
      </Stack>

      {dialog?.kind === 'add' && (
        <UserFormDialog properties={properties} onSave={createUser} onClose={() => setDialog(null)}
                        onSaved={() => { credentialsQueued(); setNotice('Account created. Its sign-in details are being emailed.'); }} />
      )}

      {dialog?.kind === 'sendCredentials' && (
        <ActionDialog title={`Send credentials to ${displayName(dialog.user)}?`} submitLabel="Send" onClose={() => setDialog(null)}
                      onSubmit={async () => { await sendCredentials(dialog.user.id!); credentialsQueued(); }}>
          <Typography>
            A new temporary password goes to <strong>{dialog.user.email}</strong>. The password they use now stops
            working, and they choose a new one when they sign in.
          </Typography>
        </ActionDialog>
      )}

      {dialog?.kind === 'deactivate' && (
        <ActionDialog title={`Deactivate ${displayName(dialog.user)}?`} submitLabel="Deactivate" destructive
                      onClose={() => setDialog(null)}
                      onSubmit={async () => { await deactivateUser(dialog.user.id!); done(); }}>
          <Typography>They can't sign in anymore. You can reactivate the account later.</Typography>
        </ActionDialog>
      )}

      <Snackbar open={notice !== null} autoHideDuration={6000} onClose={() => setNotice(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="success" variant="filled" onClose={() => setNotice(null)}>{notice}</Alert>
      </Snackbar>
    </Box>
  );
}