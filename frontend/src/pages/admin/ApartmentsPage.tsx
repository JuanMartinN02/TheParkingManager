import { useEffect, useMemo, useState } from 'react';
import { Box, CircularProgress, useMediaQuery } from '@mui/material';
import { ApiError } from '../../api/client';
import { getApartmentsOverview, type ApartmentOverview } from '../../api/apartments';
import { useProperty } from '../../auth/PropertyContext';
import { FormError } from '../../components/FormError';
import { tokens } from '../../theme/theme';
import { ApartmentDetail } from './ApartmentDetail';
import { ApartmentList } from './ApartmentList';
import { filterRows, sortByUnit, type ApartmentFilter } from './apartmentRows';

export function ApartmentsPage() {
  const { property, loading: propertyLoading, error: propertyError } = useProperty();
  const propertyId = property?.id;

  const [rows, setRows] = useState<ApartmentOverview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ApartmentFilter>('all');

  // Same breakpoint as the design: below it the list and the detail take turns on screen
  const narrow = useMediaQuery('(max-width:980px)');

  useEffect(() => {
    if (!propertyId) return;
    // An answer for the previous property must not land after switching
    let cancelled = false;
    setRows(null);
    setError(null);
    // A selection from another property means nothing here
    setSelectedId(null);

    getApartmentsOverview(propertyId)
      .then((list) => { if (!cancelled) setRows(sortByUnit(list)); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load the apartments"); });

    return () => { cancelled = true; };
  }, [propertyId]);

  // Re-filtering only when its inputs change, not on every render
  const visibleRows = useMemo(() => filterRows(rows ?? [], filter, search), [rows, filter, search]);
  const selected = rows?.find((row) => row.id === selectedId) ?? null;

  if (propertyLoading) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (!propertyId) return <FormError message={propertyError ?? 'There is no property to show.'} />;
  if (error) return <FormError message={error} />;
  if (!rows) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;

  const list = (
    <ApartmentList rows={visibleRows} totalCount={rows.length} selectedId={selectedId} onSelect={setSelectedId}
                   search={search} onSearchChange={setSearch} filter={filter} onFilterChange={setFilter} />
  );
  const detail = selected && <ApartmentDetail propertyId={propertyId} apartment={selected} onBack={narrow ? () => setSelectedId(null) : undefined} />;

  if (narrow) return selected ? detail : list;

  return (
    // Negative margin undoes the shell's page padding, so the divider runs the full height like the design
    <Box sx={{ m: -2, display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', minHeight: 'calc(100vh - 64px)' }}>
      <Box sx={{ p: 2.75, borderRight: `1px solid ${tokens.line}` }}>{list}</Box>
      <Box sx={{ p: 2.75 }}>
        {detail ?? <Box sx={{ color: 'text.secondary', mt: 1 }}>Pick an apartment to see its cars, parking and residents.</Box>}
      </Box>
    </Box>
  );
}