import { useEffect, useMemo, useState } from 'react';
import { Box, Button, CircularProgress, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { ApiError } from '../../api/client';
import { getAuditLog, type AuditActor, type AuditCategory, type AuditEntry, type AuditFilters } from '../../api/auditLog';
import { useProperty } from '../../auth/PropertyContext';
import { FormError } from '../../components/FormError';
import { formatDateTime } from '../../format';
import { tokens } from '../../theme/theme';
import { ROLE_LABELS } from './accounts';

const ALL = 'all';

const CATEGORIES: { value: AuditCategory; label: string }[] = [
  { value: 'APARTMENTS', label: 'Apartments' },
  { value: 'CARS', label: 'Cars' },
  { value: 'PARKING', label: 'Parking' },
  { value: 'SPOTS', label: 'Spots' },
  { value: 'VISITOR_PASSES', label: 'Visitor passes' },
  { value: 'ACCOUNTS', label: 'Accounts' },
  { value: 'PROPERTIES', label: 'Properties' },
];

// Who changed what, for ESW's own staff. Read-only: there's nothing to edit or delete here
export function ActivityPage() {
  const { properties } = useProperty();
  const [property, setProperty] = useState(ALL);
  const [category, setCategory] = useState(ALL);
  const [actor, setActor] = useState(ALL);
  // "" = no limit. The browser's date field gives days as "2026-12-10"
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [entries, setEntries] = useState<AuditEntry[] | null>(null);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const propertyNames = useMemo(() => new Map(properties.map((p) => [p.id, p.name])), [properties]);
  // Rebuilt only when a filter changes, so the effect below runs once per change
  const filters = useMemo<AuditFilters>(() => ({
    propertyId: property === ALL ? null : property,
    category: category === ALL ? null : (category as AuditCategory),
    actor: actor === ALL ? null : (actor as AuditActor),
    from,
    to,
  }), [property, category, actor, from, to]);
  const anyFilter = property !== ALL || category !== ALL || actor !== ALL || from !== '' || to !== '';

  // A new filter starts again from the newest page
  useEffect(() => {
    let cancelled = false;
    setEntries(null);
    setError(null);
    setPage(0);
    getAuditLog(filters, 0)
      .then((result) => {
        if (cancelled) return;
        setEntries(result.entries ?? []);
        setHasMore(result.hasMore ?? false);
      })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load the activity"); });
    return () => { cancelled = true; };
  }, [filters]);

  async function loadMore() {
    const next = page + 1;
    setLoadingMore(true);
    setError(null);
    try {
      const result = await getAuditLog(filters, next);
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

  function clearFilters() {
    setProperty(ALL);
    setCategory(ALL);
    setActor(ALL);
    setFrom('');
    setTo('');
  }

  return (
    <Box sx={{ maxWidth: 900 }}>
      <Typography variant="h1">Activity</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5 }}>
        Changes made by admins and residents, newest first. Only ESW super admins see this page.
      </Typography>

      {/* Locked while more is loading, so the next page can't land under different filters */}
      <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap', alignItems: 'center', mt: 2, mb: 1 }}>
        <TextField select size="small" label="Property" value={property} onChange={(e) => setProperty(e.target.value)}
                   disabled={loadingMore} sx={{ minWidth: 200 }}>
          <MenuItem value={ALL}>All properties</MenuItem>
          {properties.map((p) => <MenuItem key={p.id} value={p.id}>{p.name}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Type" value={category} onChange={(e) => setCategory(e.target.value)}
                   disabled={loadingMore} sx={{ minWidth: 170 }}>
          <MenuItem value={ALL}>All changes</MenuItem>
          {CATEGORIES.map((c) => <MenuItem key={c.value} value={c.value}>{c.label}</MenuItem>)}
        </TextField>
        <TextField select size="small" label="Who" value={actor} onChange={(e) => setActor(e.target.value)}
                   disabled={loadingMore} sx={{ minWidth: 150 }}>
          <MenuItem value={ALL}>Everyone</MenuItem>
          <MenuItem value="ADMINS">Admins</MenuItem>
          <MenuItem value="RESIDENTS">Residents</MenuItem>
        </TextField>
        {/* type="date" opens the phone's or browser's own calendar. min / max grey out days that would make an empty range */}
        <TextField type="date" size="small" label="From" value={from} onChange={(e) => setFrom(e.target.value)}
                   disabled={loadingMore} slotProps={{ inputLabel: { shrink: true }, htmlInput: { max: to || undefined } }} />
        <TextField type="date" size="small" label="To" value={to} onChange={(e) => setTo(e.target.value)}
                   disabled={loadingMore} slotProps={{ inputLabel: { shrink: true }, htmlInput: { min: from || undefined } }} />
        {anyFilter && <Button onClick={clearFilters} disabled={loadingMore}>Clear filters</Button>}
      </Stack>

      <FormError message={error} />
      {!entries && !error && <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 4 }} />}
      {entries?.length === 0 && (
        <Typography color="text.secondary" sx={{ mt: 2 }}>
          {anyFilter ? 'No changes match these filters.' : 'No changes recorded yet.'}
        </Typography>
      )}

      {entries && entries.length > 0 && (
        <Box component="ul" sx={{ listStyle: 'none', p: 0, m: 0 }}>
          {entries.map((entry) => (
            <Box component="li" key={entry.id} sx={{ py: 1.25, borderBottom: `1px solid ${tokens.line}` }}>
              <Typography>{entry.summary}</Typography>
              <Typography variant="body2" color="text.secondary">
                {[
                  entry.occurredAt ? formatDateTime(entry.occurredAt) : null,
                  entry.actorRole ? `${entry.actorEmail} (${ROLE_LABELS[entry.actorRole]})` : entry.actorEmail,
                  // The property is only worth showing when the list mixes several
                  filters.propertyId ? null : entry.propertyId ? propertyNames.get(entry.propertyId) ?? 'Unknown property' : 'No property',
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