// Turns what the admin types or pastes into spot labels, so the preview shows exactly what will be created

// Same as the backend's SpotLabelNormalizer ("a-12" → "A12"). Only for the preview: the backend still decides
export function normalizeLabel(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

// "A100-A150", "A100-150", "1-1000", "P001-P020"
const RANGE = /^([A-Z]*)(\d+)-([A-Z]*)(\d+)$/;

// More than this in one go is almost surely a typo (like 1-10000), and the backend refuses it anyway
export const MAX_SPOTS = 1000;

export type Parsed = { labels: string[]; problems: string[] };

export function parseSpotInput(text: string): Parsed {
  const labels: string[] = [];
  const problems: string[] = [];

  // Commas or new lines separate items. From a spreadsheet, only the first cell of each row counts
  const items = text.split(/[\n,;]/).map((item) => item.split('\t')[0].trim()).filter((item) => item !== '');

  for (const item of items) {
    const compact = item.toUpperCase().replace(/\s+/g, '');
    const range = RANGE.exec(compact);

    if (!range) {
      // Not a range: a single label, like "C5" or "A-12"
      const label = normalizeLabel(item);
      if (label === '') problems.push(`"${item}" has no letters or numbers`);
      else labels.push(label);
      continue;
    }

    const [, prefix, startText, endPrefix, endText] = range;
    const start = Number(startText);
    const end = Number(endText);
    if (endPrefix !== '' && endPrefix !== prefix) {
      problems.push(`${item}: both ends need the same letters`);
    } else if (start > end) {
      problems.push(`${item}: the first number is bigger than the second`);
    } else if (end - start + 1 > MAX_SPOTS) {
      problems.push(`${item}: that's ${end - start + 1} spots, the most in one go is ${MAX_SPOTS}`);
    } else {
      // "P001" keeps its zeros: P001, P002 … P020
      const width = startText.startsWith('0') ? startText.length : 0;
      for (let n = start; n <= end; n++) labels.push(prefix + String(n).padStart(width, '0'));
    }
  }

  return { labels, problems };
}

export type Preview = {
  // To be created: new, without repeats
  toCreate: string[];
  // Already in this property, skipped
  existing: string[];
  problems: string[];
};

export function buildPreview(text: string, existingLabels: Set<string>): Preview {
  const { labels, problems } = parseSpotInput(text);
  const unique = [...new Set(labels)];
  return {
    toCreate: unique.filter((label) => !existingLabels.has(label)),
    existing: unique.filter((label) => existingLabels.has(label)),
    problems,
  };
}