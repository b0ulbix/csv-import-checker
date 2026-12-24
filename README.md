# CSV import checker

Find the errors in a CSV file before you import it into a shop or a database. Written in TypeScript, with no runtime dependency.

```text
$ npm run check -- examples/products.csv examples/products.rules.json

line 3, price: "8,50" is not a number (use a dot, like 12.50)
line 4, sku: "TS-01" is already on line 2
line 4, stock: -3 is below 0
line 5, name: This cell is empty
line 5, status: "hidden" is not one of: active, draft

5 problem(s) in 4 rows
```

Line numbers match your text editor, even when a cell contains a line break.

## Run it

You need Node.js 22.18 or newer, which runs TypeScript directly.

## Rules

One entry per column, in a JSON file:

| Option | Meaning |
|---|---|
| `type` | `text`, `integer`, `decimal`, `email`, `date` or `url` |
| `required` | The cell cannot be empty |
| `unique` | The same value cannot appear twice |
| `oneOf` | List of accepted values |
| `min`, `max` | Limits for numbers |

The exit code is 0 when the file is ready, 1 when it has problems, and 2 when it cannot be read. You can use it in a script.

## Tests

```bash
npm install
npm test
npm run types
```

Built with the help of an AI coding tool (Claude Code).
