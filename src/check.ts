import { parseCsv } from './csv.ts';

export interface Rule {
  type?: 'text' | 'integer' | 'decimal' | 'email' | 'date' | 'url';
  required?: boolean;
  unique?: boolean;
  oneOf?: string[];
  min?: number;
  max?: number;
}

export type Rules = Record<string, Rule>;

export interface Problem {
  line: number;
  column: string;
  message: string;
}

const CHECKS: Record<NonNullable<Rule['type']>, [test: (value: string) => boolean, message: string]> = {
  text: [() => true, ''],
  integer: [(v) => /^-?\d+$/.test(v), 'is not a whole number'],
  decimal: [(v) => /^-?\d+(\.\d+)?$/.test(v), 'is not a number (use a dot, like 12.50)'],
  email: [(v) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'is not an email address'],
  date: [isDate, 'is not a date like 2026-12-31'],
  url: [(v) => URL.canParse(v) && /^https?:/i.test(v), 'is not a web address'],
};

function isDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  // JavaScript turns February 30 into March 2, so compare with the original.
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

export function checkCsv(text: string, rules: Rules): { rows: number; problems: Problem[] } {
  const [header, ...rows] = parseCsv(text);
  if (!header) return { rows: 0, problems: [{ line: 1, column: '', message: 'The file is empty' }] };

  const problems: Problem[] = [];
  const names = header.cells.map((name) => name.trim());
  for (const [name, index] of names.map((n, i) => [n, i] as const)) {
    if (names.indexOf(name) !== index) problems.push({ line: header.line, column: name, message: 'This column appears twice' });
  }
  const missing = Object.keys(rules).filter((name) => !names.includes(name));
  for (const column of missing) problems.push({ line: header.line, column, message: 'This column is missing' });

  const seen = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (row.cells.length !== names.length) {
      problems.push({ line: row.line, column: '', message: `${row.cells.length} cells instead of ${names.length}` });
      continue; // The cells are shifted: checking them would only add noise.
    }
    for (const [column, rule] of Object.entries(rules)) {
      const index = names.indexOf(column);
      if (index === -1) continue;
      const value = row.cells[index]!.trim();
      const message = checkValue(value, rule);
      if (message) problems.push({ line: row.line, column, message });

      if (rule.unique && value !== '') {
        const values = seen.get(column) ?? new Map<string, number>();
        const first = values.get(value);
        if (first !== undefined) problems.push({ line: row.line, column, message: `"${value}" is already on line ${first}` });
        else values.set(value, row.line);
        seen.set(column, values);
      }
    }
  }
  return { rows: rows.length, problems };
}

function checkValue(value: string, rule: Rule): string | null {
  if (value === '') return rule.required ? 'This cell is empty' : null;

  const [test, message] = CHECKS[rule.type ?? 'text'];
  if (!test(value)) return `"${value}" ${message}`;
  if (rule.oneOf && !rule.oneOf.includes(value)) return `"${value}" is not one of: ${rule.oneOf.join(', ')}`;
  if (rule.min !== undefined && Number(value) < rule.min) return `${value} is below ${rule.min}`;
  if (rule.max !== undefined && Number(value) > rule.max) return `${value} is above ${rule.max}`;
  return null;
}

/** A typo in the rules file would silently turn a check off, so refuse it. */
export function readRules(json: string): Rules {
  const rules: unknown = JSON.parse(json);
  if (rules === null || typeof rules !== 'object' || Array.isArray(rules)) throw new Error('The rules must be a JSON object.');

  const known = ['type', 'required', 'unique', 'oneOf', 'min', 'max'];
  for (const [column, rule] of Object.entries(rules)) {
    if (rule === null || typeof rule !== 'object') throw new Error(`The rule for "${column}" must be an object.`);
    const unknown = Object.keys(rule).find((key) => !known.includes(key));
    if (unknown) throw new Error(`Unknown option "${unknown}" for "${column}".`);
    if (rule.type !== undefined && !Object.hasOwn(CHECKS, rule.type)) throw new Error(`Unknown type "${rule.type}" for "${column}".`);
  }
  return rules as Rules;
}
