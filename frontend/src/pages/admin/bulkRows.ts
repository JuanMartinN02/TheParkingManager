import type { ApartmentOverview } from '../../api/apartments';
import type { PastedRow } from '../../paste';

// The checks the browser can make on its own before anything is sent. The backend still has the final say

// Same limits as the backend
export const MAX_APARTMENTS = 1000;
export const MAX_RESIDENTS = 300;

export type ApartmentRow = {
  line: number;
  unitNumber: string;
  maxVehicles: number;
  maxVisitorPasses: number;
  problem: string | null;
  // Already in the property: shown in the preview, not sent
  exists: boolean;
};

export type ResidentRow = {
  line: number;
  unitNumber: string;
  name: string;
  email: string;
  phone: string;
  problem: string | null;
};

// An empty cell gets 1, like the Add apartment form. Anything else must be a whole number
function readLimit(cell: string | undefined): number | null {
  if (cell === undefined || cell === '') return 1;
  return /^\d+$/.test(cell) ? Number(cell) : null;
}

export function previewApartments(rows: PastedRow[], existingUnits: Set<string>): ApartmentRow[] {
  const seen = new Set<string>();
  return rows.map(({ line, cells }) => {
    const unitNumber = cells[0] ?? '';
    const maxVehicles = readLimit(cells[1]);
    const maxVisitorPasses = readLimit(cells[2]);

    let problem: string | null = null;
    if (unitNumber === '') problem = 'Unit is missing';
    else if (seen.has(unitNumber)) problem = 'Unit is repeated in the list';
    else if (maxVehicles === null || maxVisitorPasses === null) problem = 'Cars and visitors must be whole numbers';
    seen.add(unitNumber);

    return {
      line, unitNumber, problem,
      maxVehicles: maxVehicles ?? 0,
      maxVisitorPasses: maxVisitorPasses ?? 0,
      exists: problem === null && existingUnits.has(unitNumber),
    };
  });
}

// Loose on purpose: it only catches obvious typos, the backend checks properly
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Same rule as the backend's PhoneNormalizer: 10 digits, or 11 starting with the US 1
function phoneLooksRight(phone: string): boolean {
  if (phone === '') return true;
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 || (digits.length === 11 && digits.startsWith('1'));
}

export function previewResidents(rows: PastedRow[], apartmentsByUnit: Map<string, ApartmentOverview>): ResidentRow[] {
  const seenEmails = new Set<string>();
  return rows.map(({ line, cells }) => {
    const [unitNumber = '', name = '', email = '', phone = ''] = cells;
    const apartment = apartmentsByUnit.get(unitNumber);
    const emailKey = email.toLowerCase();

    let problem: string | null = null;
    if (unitNumber === '') problem = 'Unit is missing';
    else if (!apartment) problem = `Unit ${unitNumber} isn't in this property`;
    else if (apartment.status === 'MOVED_OUT') problem = `Unit ${unitNumber} is moved out`;
    else if (name === '') problem = 'Name is missing';
    else if (email === '') problem = 'Email is missing';
    else if (!EMAIL.test(email)) problem = 'Email looks wrong';
    else if (seenEmails.has(emailKey)) problem = 'Email is repeated in the list';
    else if (!phoneLooksRight(phone)) problem = 'Phone must have 10 digits';
    seenEmails.add(emailKey);

    return { line, unitNumber, name, email, phone, problem };
  });
}

// The backend names a bad row by its place in what was sent: "residents[3].email" → 3
export function serverRowErrors(fieldErrors: Record<string, string>): Map<number, string> {
  const byIndex = new Map<number, string>();
  for (const [key, message] of Object.entries(fieldErrors)) {
    const match = /^\w+\[(\d+)\]/.exec(key);
    if (match && !byIndex.has(Number(match[1]))) byIndex.set(Number(match[1]), message);
  }
  return byIndex;
}