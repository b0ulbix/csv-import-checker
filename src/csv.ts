export interface Row {
  /** Line of the file where the row starts, as shown in a text editor. */
  line: number;
  cells: string[];
}

export class CsvError extends Error {}

/** Reads CSV text, with quoted cells that can contain separators, quotes and line breaks. */
export function parseCsv(text: string, separator = guessSeparator(text)): Row[] {
  const rows: Row[] = [];
  let cells: string[] = [];
  let cell = '';
  let quoted = false;
  let line = 1;
  let start = 1;

  const endRow = () => {
    cells.push(cell);
    if (cells.length > 1 || cells[0] !== '') rows.push({ line: start, cells });
    cells = [];
    cell = '';
  };

  text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '\n') line++;

    if (quoted) {
      if (char !== '"') cell += char;
      else if (text[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (char === '"' && cell === '') {
      quoted = true;
    } else if (char === separator) {
      cells.push(cell);
      cell = '';
    } else if (char === '\n') {
      endRow();
      start = line;
    } else {
      cell += char;
    }
  }
  if (quoted) throw new CsvError(`A quote opened in the row at line ${start} is never closed.`);
  endRow();
  return rows;
}

/** Excel uses ";" in several countries, so the first line decides. */
function guessSeparator(text: string): string {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? '';
  const count = (separator: string) => firstLine.split(separator).length;
  return [',', ';', '\t'].reduce((best, separator) => (count(separator) > count(best) ? separator : best));
}
