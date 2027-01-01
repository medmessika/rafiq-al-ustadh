import { readFileSync, writeFileSync } from 'node:fs';

const path = 'client/index.html';
let source = readFileSync(path, 'utf8');
const start = source.indexOf('        function gradebookPdfPages(){');
const end = source.indexOf('\n        async function exportGradebookPdf', start);

if (start < 0 || end < 0) throw new Error('Gradebook PDF function boundaries were not found.');

const before = source.slice(start, end);
const after = before.replaceAll('${{', '${');
if (before === after) throw new Error('No malformed gradebook template expressions were found.');

source = source.slice(0, start) + after + source.slice(end);
writeFileSync(path, source);
