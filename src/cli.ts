import { readFileSync } from 'node:fs';
import { checkCsv, readRules } from './check.ts';

const [csvFile, rulesFile] = process.argv.slice(2);
if (!csvFile || !rulesFile) {
  console.error('Usage: npm run check -- <file.csv> <rules.json>');
  process.exit(2);
}

try {
  const { rows, problems } = checkCsv(readFileSync(csvFile, 'utf8'), readRules(readFileSync(rulesFile, 'utf8')));
  for (const { line, column, message } of problems) {
    console.log(`line ${line}${column && `, ${column}`}: ${message}`);
  }
  console.log(problems.length ? `\n${problems.length} problem(s) in ${rows} rows` : `${rows} rows, ready to import`);
  process.exitCode = problems.length ? 1 : 0;
} catch (error) {
  console.error((error as Error).message);
  process.exitCode = 2;
}
