from pathlib import Path
import re

path = Path('/home/ubuntu/teacher-assistant-web-v2/client/index.html')
text = path.read_text()
old_rows = "const rows = reportRows(gId).map(r=>`<tr><td style=\"padding:4px 6px;border:1px solid #cbd5e1;font-size:11px\"><b>${r[0]}</b></td><td style=\"padding:4px 6px;border:1px solid #cbd5e1;text-align:center;font-size:11px\">${r[1]}</td><td style=\"padding:4px 6px;border:1px solid #cbd5e1;text-align:center;font-size:11px\">${r[2]}</td><td style=\"padding:4px 6px;border:1px solid #cbd5e1;text-align:center;font-size:11px\">${r[3]}</td><td style=\"padding:4px 6px;border:1px solid #cbd5e1;text-align:center;font-size:11px\">${r[4]}/20</td><td style=\"padding:4px 6px;border:1px solid #cbd5e1;font-size:11px\">${r[5]}</td></tr>`).join('');"
new_rows = "const rows = reportRows(gId).map((r,index)=>`<tr><td class=\"tracking-pdf-index\">${index+1}</td><td class=\"tracking-pdf-name\"><b>${escapeHtml(r[0])}</b></td><td>${escapeHtml(r[1])}</td><td>${escapeHtml(r[2])}</td><td>${escapeHtml(r[3])}</td><td class=\"tracking-pdf-score\">${escapeHtml(r[4])}/20</td><td class=\"tracking-pdf-notes\">${escapeHtml(r[5]||'—')}</td></tr>`).join('');"
if old_rows not in text:
    raise SystemExit('old rows not found')
text = text.replace(old_rows, new_rows, 1)
new_html = r'''          const html = `<section class="tracking-pdf-page"><style>
            .tracking-pdf-page{box-sizing:border-box;direction:rtl;width:794px;min-height:1123px;padding:22px 24px 20px;border:1.5px solid #4b5563;background:#fff;color:#17202a;font-family:'Tajawal',Arial,sans-serif}
            .tracking-pdf-head{display:grid;grid-template-columns:1fr 1fr;gap:16px;align-items:center;border-bottom:2px solid #374151;padding:0 4px 10px}
            .tracking-pdf-head-right{text-align:right;font-size:12px;line-height:1.7;font-weight:700}.tracking-pdf-head-left{text-align:left;font-size:11px;line-height:1.8;border-inline-start:1px solid #9ca3af;padding-inline-start:12px}
            .tracking-pdf-title{text-align:center;font-size:21px;line-height:1.25;font-weight:900;margin:12px 0 5px;color:#111827}
            .tracking-pdf-meta{display:flex;justify-content:center;flex-wrap:wrap;gap:5px 16px;font-size:11px;line-height:1.4;margin-bottom:11px;color:#374151}.tracking-pdf-meta b{color:#111827}
            .tracking-pdf-table{width:100%;border-collapse:collapse;table-layout:fixed;border:1.5px solid #374151;font-size:11px;line-height:1.35}
            .tracking-pdf-table th,.tracking-pdf-table td{box-sizing:border-box;border:1px solid #4b5563;text-align:center;vertical-align:middle;padding:6px 5px;min-height:30px;overflow:hidden;word-break:break-word}
            .tracking-pdf-table th{background:#f0f1f2;color:#111827;font-size:11px;font-weight:900;padding:8px 4px}.tracking-pdf-table tbody tr:nth-child(even){background:#fafafa}.tracking-pdf-table tbody td{height:31px}.tracking-pdf-table th:nth-child(1),.tracking-pdf-table td:nth-child(1){width:5%}.tracking-pdf-table th:nth-child(2),.tracking-pdf-table td:nth-child(2){width:27%;text-align:right;padding-right:8px}.tracking-pdf-table th:nth-child(3),.tracking-pdf-table td:nth-child(3),.tracking-pdf-table th:nth-child(4),.tracking-pdf-table td:nth-child(4),.tracking-pdf-table th:nth-child(5),.tracking-pdf-table td:nth-child(5){width:9%}.tracking-pdf-table th:nth-child(6),.tracking-pdf-table td:nth-child(6){width:11%}.tracking-pdf-table th:nth-child(7),.tracking-pdf-table td:nth-child(7){width:30%;text-align:right;padding-right:8px}.tracking-pdf-index,.tracking-pdf-score{font-weight:900}.tracking-pdf-notes{line-height:1.45}.tracking-pdf-footer{display:flex;justify-content:space-between;gap:12px;margin-top:12px;padding:9px 4px 0;border-top:1px dashed #6b7280;font-size:11px;font-weight:700;color:#374151}.tracking-pdf-footer span{white-space:nowrap}
          </style><header class="tracking-pdf-head"><div class="tracking-pdf-head-right"><b>الجمهورية الجزائرية الديمقراطية الشعبية</b><br>وزارة التربية الوطنية<br>ملخص المتابعة التربوية</div><div class="tracking-pdf-head-left"><div><b>الأستاذ:</b> ${teacher}</div><div><b>المادة:</b> ${subject}</div><div><b>الموسم:</b> ${schoolYear}</div></div></header><h1 class="tracking-pdf-title">ملخص التتبع والمتابعة التربوية</h1><div class="tracking-pdf-meta"><span><b>القسم:</b> ${group}</span><span><b>الفترة:</b> ${term}</span><span><b>من:</b> ${escapeHtml(formatDate(summaryFrom.value))}</span><span><b>إلى:</b> ${escapeHtml(formatDate(summaryTo.value))}</span></div><table class="tracking-pdf-table"><thead><tr><th>م</th><th>التلميذ</th><th>غياب</th><th>تأخر</th><th>سلوك</th><th>النقطة</th><th>الملاحظات</th></tr></thead><tbody>${rows||`<tr><td colspan="7" style="height:55px">لا توجد بيانات للتلاميذ في هذا القسم</td></tr>`}</tbody></table><footer class="tracking-pdf-footer"><span>عدد التلاميذ: ${reportRows(gId).length}</span><span>إمضاء الأستاذ: __________________</span><span>ختم وتوقيع الإدارة: __________________</span></footer></section>`;
'''
pattern = re.compile(r"          const html = `.*?`;\n          const area = document\.getElementById\('pdf-render-area'\);", re.S)
match = pattern.search(text)
if not match:
    raise SystemExit('html block not found')
text = text[:match.start()] + new_html + "          const area = document.getElementById('pdf-render-area');" + text[match.end():]
text = text.replace("const pageWidth = 210, pageHeight = 297, margin = 10;", "const pageWidth = 210, pageHeight = 297, margin = 7;", 1)
path.write_text(text)
print('tracking summary layout replaced')
