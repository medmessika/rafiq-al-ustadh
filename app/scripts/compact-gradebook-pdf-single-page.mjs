import { readFileSync, writeFileSync } from 'node:fs';

const path = 'client/index.html';
let source = readFileSync(path, 'utf8');
const start = source.indexOf('        function gradebookPdfPages(){');
const end = source.indexOf('\n        async function exportGradebookPdf', start);

if (start < 0 || end < 0) throw new Error('Gradebook PDF function boundaries were not found.');

let section = source.slice(start, end);
const oldPaging = /\s*const chunks=\[\];\s*for\(let index=0;index<rows\.length;index\+=25\)chunks\.push\(rows\.slice\(index,index\+25\)\);\s*const totalPages=Math\.max\(1,chunks\.length\);\s*for\(let pageIndex=0;pageIndex<totalPages;pageIndex\+\+\)\{\s*const pageRows=chunks\[pageIndex\]\|\|\[\];/;

if (!oldPaging.test(section)) throw new Error('Existing gradebook paging layout was not found.');

section = section.replace(oldPaging, `
            const rowCount=Math.max(35,rows.length);
            const density=rowCount>35?'dense':'standard';
            const pageIndex=0,totalPages=1,pageRows=rows;{`);
section = section.replace('Array.from({length:25}', 'Array.from({length:rowCount}');
section = section.replace('<section class="gradebook-pdf-page">', '<section class="gradebook-pdf-page ${density}">');
section = section.replace('padding:18px 18px 14px', 'padding:8px 9px 7px');
section = section.replace('border-bottom:4px solid #55c7dd;padding:13px 15px', 'border-bottom:3px solid #55c7dd;padding:8px 10px');
section = section.replace('font-size:25px', 'font-size:19px');
section = section.replace('margin:5px 0 0;color:#c6edf4;font-size:13px', 'margin:2px 0 0;color:#c6edf4;font-size:10px');
section = section.replace('min-width:200px', 'min-width:176px');
section = section.replace('font-size:12px;line-height:1.8', 'font-size:10px;line-height:1.45');
section = section.replace('margin-top:8px;padding:4px 9px', 'margin-top:4px;padding:3px 7px');
section = section.replace('margin-top:12px;table-layout:fixed;font-size:10px', 'margin-top:6px;table-layout:fixed;font-size:9px');
section = section.replace('padding:5px 3px', 'padding:2px 2px');
section = section.replace('font-size:11px;font-weight:900', 'font-size:9px;font-weight:900');
section = section.replace('font-size:8.5px;line-height:1.2', 'font-size:7.5px;line-height:1.05');
section = section.replace('height:19px', 'height:13px');
section = section.replace('margin-top:11px;padding-top:8px', 'margin-top:5px;padding-top:4px');
section = section.replace('font-size:11px;color:#38536a', 'font-size:9px;color:#38536a');
section = section.replace('.gradebook-pdf-footer b{color:#123a58}', '.gradebook-pdf-footer b{color:#123a58}.gradebook-pdf-page.standard .gradebook-pdf-blank td{height:13px}.gradebook-pdf-page.dense .gradebook-pdf-table{font-size:8px}.gradebook-pdf-page.dense .gradebook-pdf-table th,.gradebook-pdf-page.dense .gradebook-pdf-table td{padding:1px}.gradebook-pdf-page.dense .gradebook-pdf-blank td{height:10px}.gradebook-pdf-page.dense .gradebook-pdf-advice{font-size:6.8px}');

source = source.slice(0, start) + section + source.slice(end);
writeFileSync(path, source);
