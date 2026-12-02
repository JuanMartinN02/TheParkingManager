import type { ApartmentOverview, ParkingSummary } from '../../api/apartments';
import type { Flag } from '../../components/StatusFlag';
import { formatDate } from '../../format';

// Filter values match the flags, so "Without a permit" is simply flag === 'noPermit'
export type ApartmentFilter = 'all' | Flag;

// numeric: true compares digit runs as numbers: 2B, 12, 301, 1001 instead of 1001, 12, 2B, 301
const unitOrder = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });

export function sortByUnit(rows: ApartmentOverview[]): ApartmentOverview[] {
  return [...rows].sort((a, b) => unitOrder.compare(a.unitNumber ?? '', b.unitNumber ?? ''));
}

export function flagFor(row: ApartmentOverview): Flag {
  if (row.status === 'MOVED_OUT') return 'movedOut';
  // A car with nothing active reads "No active permit" to a tow driver. No cars, no risk
  if ((row.vehicleCount ?? 0) > 0 && (row.activeAuthorizations ?? []).length === 0) return 'noPermit';
  return 'active';
}

export function filterRows(rows: ApartmentOverview[], filter: ApartmentFilter, search: string): ApartmentOverview[] {
  const term = search.trim().toLowerCase();
  return rows.filter((row) =>
    (filter === 'all' || flagFor(row) === filter) &&
    (term === '' || (row.unitNumber ?? '').toLowerCase().includes(term)));
}

// "Spot B1 until Dec 31, 2026" or "Permit, no expiry"
export function describeParking(parking: ParkingSummary): string {
  const what = parking.spotLabel ? `Spot ${parking.spotLabel}` : 'Permit';
  return parking.validUntil ? `${what} until ${formatDate(parking.validUntil)}` : `${what}, no expiry`;
}