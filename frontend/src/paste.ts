// Turns rows copied from Excel or Google Sheets into cells. A copied range arrives as plain text:
// one line per row, cells separated by tabs

export type PastedRow = {
  // The row's line in the box, so the preview can point at it
  line: number;
  cells: string[];
};

// A first row starting with one of these is the spreadsheet's header, not an apartment
const HEADER_WORDS = ['unit', 'unit number', 'apartment', 'apt'];

export function parsePastedRows(text: string): PastedRow[] {
  const rows: PastedRow[] = [];
  text.split(/\r?\n/).forEach((rawLine, index) => {
    const cells = rawLine.split('\t').map((cell) => cell.trim());
    // Empty lines are skipped: a copy from Excel often ends with one
    if (cells.every((cell) => cell === '')) return;
    rows.push({ line: index + 1, cells });
  });
  if (rows.length > 0 && HEADER_WORDS.includes(rows[0].cells[0].toLowerCase())) rows.shift();
  return rows;
}