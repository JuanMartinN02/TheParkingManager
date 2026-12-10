import { useEffect, useMemo, useState } from 'react';
import { Alert, Box, CircularProgress, Snackbar, useMediaQuery } from '@mui/material';
import { ApiError } from '../../api/client';
import {
  createApartment, createApartmentsBulk, getApartmentsOverview, type ApartmentOverview, type MoveOutResult,
} from '../../api/apartments';
import { createResidentsBulk } from '../../api/users';
import { useProperty } from '../../auth/PropertyContext';
import { FormError } from '../../components/FormError';
import { tokens } from '../../theme/theme';
import { ApartmentDetail } from './ApartmentDetail';
import { ApartmentFormDialog } from './ApartmentFormDialog';
import { ApartmentList } from './ApartmentList';
import { filterRows, sortByUnit, type ApartmentFilter } from './apartmentRows';
import { PasteApartmentsDialog } from './PasteApartmentsDialog';
import { PasteResidentsDialog } from './PasteResidentsDialog';

function moveOutSummary(result: MoveOutResult): string {
  return `Unit ${result.unitNumber} moved out: ${result.vehiclesRemoved ?? 0} car(s) and ${result.authorizationsRemoved ?? 0} ` +
    `parking item(s) removed, ${result.accountsDeactivated ?? 0} account(s) deactivated, ` +
    `${result.visitorPassesCancelled ?? 0} visitor pass(es) cancelled.`;
}

export function ApartmentsPage() {
  const { property, loading: propertyLoading, error: propertyError } = useProperty();
  const propertyId = property?.id;

  const [rows, setRows] = useState<ApartmentOverview[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ApartmentFilter>('all');
  // Goes up by one after every change; the list and the detail reload when it does
  const [version, setVersion] = useState(0);
  const [adding, setAdding] = useState(false);
  const [pasting, setPasting] = useState<'apartments' | 'residents' | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Same breakpoint as the design: below it the list and the detail take turns on screen
  const narrow = useMediaQuery('(max-width:980px)');

  // A different property starts clean: its list must not mix with the previous one
  useEffect(() => {
    setRows(null);
    setSelectedId(null);
  }, [propertyId]);

  useEffect(() => {
    if (!propertyId) return;
    // An answer for the previous property must not land after switching
    let cancelled = false;
    setError(null);

    getApartmentsOverview(propertyId)
      .then((list) => { if (!cancelled) setRows(sortByUnit(list)); })
      .catch((err) => { if (!cancelled) setError(err instanceof ApiError ? err.message : "Can't load the apartments"); });

    return () => { cancelled = true; };
  }, [propertyId, version]);

  // Re-filtering only when its inputs change, not on every render
  const visibleRows = useMemo(() => filterRows(rows ?? [], filter, search), [rows, filter, search]);
  const selected = rows?.find((row) => row.id === selectedId) ?? null;
  // What the paste dialogs check pasted units against
  const existingUnits = useMemo(() => new Set((rows ?? []).map((row) => row.unitNumber ?? '')), [rows]);
  const apartmentsByUnit = useMemo(() => new Map((rows ?? []).map((row) => [row.unitNumber ?? '', row])), [rows]);
  const reload = () => setVersion((v) => v + 1);

  if (propertyLoading) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;
  if (!propertyId) return <FormError message={propertyError ?? 'There is no property to show.'} />;
  if (error) return <FormError message={error} />;
  if (!rows) return <CircularProgress sx={{ display: 'block', mx: 'auto', mt: 6 }} />;

  const list = (
    <ApartmentList rows={visibleRows} totalCount={rows.length} selectedId={selectedId} onSelect={setSelectedId}
                   search={search} onSearchChange={setSearch} filter={filter} onFilterChange={setFilter}
                   onAdd={() => setAdding(true)} onPasteApartments={() => setPasting('apartments')}
                   onPasteResidents={() => setPasting('residents')} />
  );
  const detail = selected && (
    <ApartmentDetail propertyId={propertyId} apartment={selected} version={version} onChanged={reload}
                     onMovedOut={(result) => setNotice(moveOutSummary(result))}
                      // The unit no longer exists, so nothing stays selected
                     onDeleted={(unitNumber) => { setSelectedId(null); reload(); setNotice(`Unit ${unitNumber} deleted.`); }}
                     onBack={narrow ? () => setSelectedId(null) : undefined} />
  );

  return (
    <>
      {narrow ? (selected ? detail : list) : (
        // Negative margin undoes the shell's page padding, so the divider runs the full height like the design
        <Box sx={{ m: -2, display: 'grid', gridTemplateColumns: 'minmax(0, 1.35fr) minmax(0, 1fr)', minHeight: 'calc(100vh - 64px)' }}>
          <Box sx={{ p: 2.75, borderRight: `1px solid ${tokens.line}` }}>{list}</Box>
          <Box sx={{ p: 2.75 }}>
            {detail ?? <Box sx={{ color: 'text.secondary', mt: 1 }}>Pick an apartment to see its cars, parking and residents.</Box>}
          </Box>
        </Box>
      )}

      {adding && (
        <ApartmentFormDialog onSave={(input) => createApartment(propertyId, input)} onClose={() => setAdding(false)}
                             // The new apartment opens right away, so the admin can add its cars next
                             onSaved={(saved) => { setAdding(false); reload(); setSelectedId(saved.id ?? null); }} />
      )}

      {pasting === 'apartments' && (
        <PasteApartmentsDialog existingUnits={existingUnits} onClose={() => setPasting(null)}
                               onSave={(apartments) => createApartmentsBulk(propertyId, apartments)}
                               onSaved={(created, skipped) => {
                                 setPasting(null);
                                 reload();
                                 setNotice(`${created} apartment(s) created${skipped > 0 ? `, ${skipped} already existed` : ''}.`);
                               }} />
      )}

      {pasting === 'residents' && (
        <PasteResidentsDialog apartmentsByUnit={apartmentsByUnit} onClose={() => setPasting(null)}
                              onSave={(residents) => createResidentsBulk(propertyId, residents)}
                              onSaved={(created) => {
                                setPasting(null);
                                reload();
                                setNotice(`${created} resident account(s) created. Each one gets an email with their sign-in details.`);
                              }} />
      )}

      {/* Big actions (move-out, pastes) say what they did, so nothing changes without the admin knowing */}
      <Snackbar open={notice !== null} autoHideDuration={8000} onClose={() => setNotice(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert severity="info" variant="filled" onClose={() => setNotice(null)}>{notice}</Alert>
      </Snackbar>
    </>
  );
}