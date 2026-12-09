import { useEffect, useMemo, useState } from 'react';
import { Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import { getAuditLog, type AuditEntry } from '../../api/auditLog';
import { useProperty } from '../../auth/PropertyContext';
import { FormError } from '../../components/FormError';
import { formatDateTime } from '../../format';
import { tokens } from '../../theme/theme';

const ALL = 'all';

const ROLE_LABEL: Record<string, string> = {
  SUPER_ADMIN: 'Super admin',
  PROPERTY_ADMIN: 'Property admin',
};

// Who changed what, for ESW's own staff. Read-only: there's nothing to edit or delete here
export function ActivityPage() {
  const { properties } = useProperty();
  const [filter, setFilter] = useState(ALL);
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const propertyNames = useMemo(() => new Map(properties.map((p) => [p.id, p.name])), [properties]);
  const propertyId = filter === ALL ? null : filter;

  // A new filter starts again from the newest page
  useEffect(() => {
    let cancelled = false;
    setEntries(null);
    setError(null);
    setPage(0);
    getAuditLog(propertyId, 0)
      .then((result) => {
        if (cancelled) return;
        setEntries(result.entries ?? []);
        setHasMore(result.hasMore ?? false);
      })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load the activity"); });
    return () => { cancelled = true; };
  }, [propertyId]);

  async function loadMore() {
    const next = page + 1;
    setLoadingMore(true);
    setError(null);
    try {
      const result = await getAuditLog(propertyId, next);
      // A change made while reading shifts the pages by one, so an entry can come twice: keep it once
      setEntries((current) => {
        const seen = new Set((current ?? []).map((entry) => entry.id));
        return [...(current ?? []), ...(result.entries ?? []).filter((entry) => !seen.has(entry.id))];
      });
      setHasMore(result.hasMore ?? false);
      setPage(next);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Can't load more");
    } finally {
      setLoadingMore(false);
    }
  }

  return (
    <Box sx={{ maxWidth: 900 }}>
      <Typography variant="h1">Activity</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5 }}>
        Changes made by admins, newest first. Only ESW super admins see this page.
      </Typography>

      {/* Locked while more is loading, so the next page can't land under a different filter */}
      <TextField select size="small" value={filter} onChange={(e) => setFilter(e.target.value)} disabled={loadingMore}
                 slotProps={{ htmlInput: { 'aria-label': 'Property' } }} sx={{ mt: 2, mb: 1, minWidth: 240 }}>
        <MenuItem value={ALL}>All properties</MenuItem>
        {properties.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
      </TextField>

      <FormError message={error} />
      {!entries && !error && <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 4 }} />}
      {entries?.length === 0 && <Typography color="text.secondary" sx={{ mt: 2 }}>No changes recorded yet.</Typography>}

      {entries && entries.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {entries.map((entry) => (
            <Box component="li" key={entry.id} sx={{ py: 1.25, borderBottom: `1px solid ${tokens.line}` }}>
              <Typography>{entry.summary}</Typography>
              <Typography variant="body2" color="text.secondary">
                {[
                  entry.occurredAt ? formatDateTime(entry.occurredAt) : null,
                  `${entry.actorEmail} (${ROLE_LABEL[entry.actorRole ?? ''] ?? entry.actorRole})`,
                  // The property is only worth showing when the list mixes several
                  propertyId ? null : entry.propertyId ? propertyNames.get(entry.propertyId) ?? 'Unknown property' : 'No property',
                ].filter(Boolean).join(' · ')}
              </Typography>
            </Box>
          ))}
        </Box>
      )}

      {hasMore && (
        <Stack sx={{ alignItems: 'center', mt: 2 }}>
          <Button variant="outlined" onClick={() => void loadMore()} disabled={loadingMore}>
            {loadingMore ? 'Loading…' : 'Load more'}
          </Button>
        </Stack>
      )}
    </Box>
  );
}