// A bounded RFC-style reader. Raw values are local-only and never appear in errors.
export function readCsv(input: string): string[][] {
  if (input.length > 1_000_000) throw new Error('CSV exceeds the 1 MB local parsing limit');
  const rows: string[][] = [];
  let row: string[] = [], cell = '', quoted = false, closed = false;
  const endCell = () => { row.push(cell); cell = ''; closed = false; if (row.length > 100) throw new Error('Too many CSV columns'); };
  const endRow = () => { endCell(); if (row.some(c => c.trim())) rows.push(row); row = []; if (rows.length > 2001) throw new Error('Maximum 2000 transactions per import'); };
  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    if (quoted) {
      if (char === '"') { if (input[i + 1] === '"') {cell += '"'; i++;} else {quoted = false; closed = true;} }
      else cell += char;
    } else if (char === '"') {
      if (cell.length || closed) throw new Error('Malformed CSV quotes');
      quoted = true;
    } else if (char === ',') endCell();
    else if (char === '\r' || char === '\n') { if (char === '\r' && input[i + 1] === '\n') i++; endRow(); }
    else { if (closed && char.trim()) throw new Error('Unexpected text after CSV quote'); if (!closed) cell += char; }
    if (cell.length > 10000) throw new Error('CSV field too long');
  }
  if (quoted) throw new Error('Unclosed CSV quote');
  if (cell.length || row.length || closed) endRow();
  return rows;
}
