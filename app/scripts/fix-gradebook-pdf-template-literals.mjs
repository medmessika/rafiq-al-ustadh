import { readFileSync, writeFileSync } from 'node:fs';

const path = 'client/index.html';
let source = readFileSync(path, 'utf8');
const start = source.indexOf('        function gradebookPdfPages(){');
const end = source.indexOf('\n        async function exportLessonPdf(){', start);

if (start < 0 || end < 0) {
  throw new Error('Gradebook PDF function boundaries were not found.');
}

const before = source.slice(start, end);
const after = before.replaceAll('\\`', '`').replaceAll('\\${', '${');

if (before === after) {
  throw new Error('No escaped gradebook PDF template literals were found.');
}

source = source.slice(0, start) + after + source.slice(end);
writeFileSync(path, source);
