/** Quoted commas, escaped quotes, CRLF, BOM, and multiline cells are preserved. */
export function parseArchiveCsv(input: string): Record<string, string>[] {
  const rows: string[][] = [];
  let row: string[] = [], field = "", quoted = false;
  const data = input.replace(/^\uFEFF/, "");
  for (let index = 0; index < data.length; index++) {
    const char = data[index];
    if (char === '"') {
      if (quoted && data[index + 1] === '"') { field += '"'; index++; }
      else quoted = !quoted;
    } else if (!quoted && char === ",") {
      row.push(field); field = "";
    } else if (!quoted && (char === "\n" || char === "\r")) {
      if (char === "\r" && data[index + 1] === "\n") index++;
      row.push(field); rows.push(row); row = []; field = "";
    } else field += char;
  }
  if (quoted) throw new Error("The snapshot contains an unterminated quoted field.");
  if (field || row.length) { row.push(field); rows.push(row); }
  const header = rows.shift() ?? [];
  if (new Set(header).size !== header.length) throw new Error("The snapshot has duplicate column names.");
  return rows.filter(r => r.some(Boolean)).map(r => {
    if (r.length !== header.length) throw new Error("A snapshot row does not match its column headers.");
    return Object.fromEntries(header.map((h, index) => [h, r[index]]));
  });
}
