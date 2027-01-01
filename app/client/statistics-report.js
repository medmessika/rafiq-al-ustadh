/* رفيق الأستاذ — بناء صفحات تقرير تحليل النتائج HTML للتصدير PDF.
   الصفحات تُرسم بـ html2canvas فيتصرف متصفح الهاتف بالعربية
   والاتجاهين صحيحًا، على عكس الرسم المتجهي المباشر في jsPDF. */
(function (global) {
  'use strict';
  var NAVY = '#0b3556', GOLD = '#c9a227', TEAL = '#0f766e', INK = '#17323f', MUTED = '#5b7180';
  var CSS = [
    '.sr-page{box-sizing:border-box;width:794px;min-height:1123px;padding:20px 24px 54px;background:#ffffff;color:' + INK + ';direction:inherit;font-family:Tajawal,Arial,sans-serif;position:relative;overflow:visible}',
    '.sr-page *{box-sizing:border-box}',
    '.sr-head{background:' + NAVY + ';color:#fff;border-radius:8px;padding:12px 16px;border-bottom:3px solid ' + GOLD + '}',
    '.sr-republic{font-size:17px;font-weight:800;color:' + GOLD + '}',
    '.sr-title{font-size:26px;font-weight:900;line-height:1.35;margin:6px 0 4px}',
    '.sr-sub{font-size:14px;color:#d7e6f2;line-height:1.7}',
    '.sr-meta{display:flex;justify-content:space-between;gap:16px;font-size:13px;color:' + MUTED + ';margin:8px 2px}',
    '.sr-cards{display:flex;gap:8px;margin:10px 0}',
    '.sr-card{flex:1;background:#f2f7fa;border:1px solid #d9e6ee;border-top:3px solid ' + TEAL + ';border-radius:8px;padding:8px 6px;text-align:center}',
    '.sr-card.gold{border-top-color:' + GOLD + '}.sr-card.navy{border-top-color:' + NAVY + '}.sr-card.red{border-top-color:#d95f59}',
    '.sr-card .v{font-size:24px;font-weight:900;color:' + NAVY + ';line-height:1.2}',
    '.sr-card .l{font-size:13px;font-weight:700;color:' + MUTED + ';margin-top:2px}',
    '.sr-card .c{font-size:11px;color:' + MUTED + '}',
    '.sr-h{font-size:19px;font-weight:900;color:' + NAVY + ';margin:10px 0 5px;border-inline-start:4px solid ' + GOLD + ';padding-inline-start:10px}',
    '.sr-p{font-size:15px;line-height:2;text-align:justify}',
    '.sr-formula{background:#fdf6e0;border:1.5px solid ' + GOLD + ';border-radius:8px;padding:12px 16px;margin:12px 0;font-size:16px;line-height:2}',
    '.sr-formula .latin{direction:ltr;text-align:center;font-weight:900;font-size:18px;color:' + NAVY + '}',
    '.sr-table{width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse;font-size:13px;margin:8px 0}',
    '.sr-table th,.sr-table td{overflow-wrap:break-word;word-break:break-word;line-height:1.45}',
    '.sr-dist-table{font-size:12px}',
    '.sr-dist-table th,.sr-dist-table td{padding:6px 3px}',
    '.sr-table th{background:' + NAVY + ';color:#fff;padding:6px 4px;font-weight:800;text-align:center}',
    '.sr-table td{padding:4px;border-bottom:1px solid #e2ecf2;text-align:center}',
    '.sr-table td.name{text-align:start;font-weight:700}',
    '.sr-table tr.alt td{background:#f2f7fa}',
    '.sr-cols{display:flex;align-items:flex-end;gap:10px;height:190px;border-bottom:2px solid #cbdbe6;padding:0 6px;margin-top:8px}',
    '.sr-col{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%}',
    '.sr-col .bar{width:72%;border-radius:6px 6px 0 0;min-height:2px}',
    '.sr-col .n{font-size:14px;font-weight:900;color:' + NAVY + ';margin-bottom:4px}',
    '.sr-col-labels{display:flex;gap:10px;padding:6px 6px 0}',
    '.sr-col-labels div{flex:1;text-align:center;font-size:11.5px;color:' + MUTED + ';font-weight:700;line-height:1.5}',
    '.sr-bar-row{display:flex;align-items:center;gap:10px;margin:7px 0;font-size:14px}',
    '.sr-bar-row .lab{width:135px;font-weight:700}',
    '.sr-bar-track{flex:1;height:20px;background:#e8f0f5;border-radius:10px;overflow:hidden}',
    '.sr-bar-fill{height:100%;border-radius:10px;background:' + TEAL + '}',
    '.sr-bar-row .val{width:100px;font-weight:900;color:' + NAVY + '}',
    '.sr-flex{display:flex;gap:24px;align-items:flex-start}',
    '.sr-legend{font-size:13.5px;line-height:1.9}',
    '.sr-dot{display:inline-block;width:12px;height:12px;border-radius:3px;margin-inline-end:7px;vertical-align:-1px}',
    '.sr-donuts{display:flex;gap:14px;flex-wrap:wrap;justify-content:center;margin:12px 0}',
    '.sr-donut{text-align:center;width:150px}',
    '.sr-donut .cap{font-size:13px;font-weight:800;color:' + NAVY + ';margin-top:4px;line-height:1.6}',
    '.sr-note{background:#eef6f3;border:1px solid #bfe0d6;border-radius:8px;padding:8px 12px;font-size:14px;line-height:1.7;margin:8px 0}',
    '.sr-warn{background:#fdf1ec;border:1px solid #f0c9b8;border-radius:8px;padding:8px 12px;font-size:14px;line-height:1.7;margin:8px 0}',
    '.sr-list{margin:6px 0;padding-inline-start:22px;font-size:14.5px;line-height:1.75}',
    '.sr-foot{position:absolute;bottom:14px;right:24px;left:24px;display:flex;justify-content:space-between;font-size:11.5px;color:' + MUTED + ';border-top:1px solid #d9e6ee;padding-top:8px}',
    '.num{direction:ltr;unicode-bidi:embed;font-weight:800}'
  ].join('\n');

  /* عزل اسم القسم حتى لا ينقلب ترتيب أرقامه وحروفه المختصرة */
  function bidi(value) { return '\u2067' + String(value === null || value === undefined ? '' : value) + '\u2069'; }
  function esc(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function num(value) { return '<span class="num">' + esc(value) + '</span>'; }
  function pct(part, total) { return total ? (part / total * 100).toFixed(1) : '0.0'; }

  function wideBands(analysis) {
    var d = analysis.distribution || [];
    function sum(i, j) { var t = 0; for (var k = i; k <= j; k++) t += (d[k] ? d[k].count : 0); return t; }
    return [
      { label: 'أقل من 8', count: sum(0, 0), color: '#d95f59' },
      { label: 'من 8 إلى أقل من 10', count: sum(1, 1), color: '#e5a23c' },
      { label: 'من 10 إلى أقل من 14', count: sum(2, 3), color: '#3d8aa8' },
      { label: '14 فأكثر', count: sum(4, 6), color: '#0d665d' }
    ];
  }

  /* دائرة SVG بقطاعات stroke-dasharray، ونص مركزي فوقها. */
  function donut(segments, centerTop, centerBottom, size) {
    size = size || 150;
    var r = 54, c = 2 * Math.PI * r;
    var total = segments.reduce(function (s, x) { return s + x.value; }, 0);
    var offset = 0, circles = '';
    if (!total) {
      circles = '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="#e2ecf2" stroke-width="20"/>';
    } else {
      segments.forEach(function (seg) {
        if (!seg.value) return;
        var len = seg.value / total * c;
        circles += '<circle cx="70" cy="70" r="' + r + '" fill="none" stroke="' + seg.color +
          '" stroke-width="20" stroke-dasharray="' + len.toFixed(2) + ' ' + (c - len).toFixed(2) +
          '" stroke-dashoffset="' + (-offset).toFixed(2) + '" transform="rotate(-90 70 70)"/>';
        offset += len;
      });
    }
    return '<div style="position:relative;width:' + size + 'px;height:' + size + 'px;margin:0 auto">' +
      '<svg width="' + size + '" height="' + size + '" viewBox="0 0 140 140">' + circles + '</svg>' +
      '<div style="position:absolute;top:' + Math.round(size*0.34) + 'px;right:0;left:0;text-align:center">' +
      '<div style="font-size:24px;font-weight:900;color:' + NAVY + ';direction:ltr">' + esc(centerTop) + '</div>' +
      (centerBottom ? '<div style="font-size:11.5px;color:' + MUTED + ';font-weight:700">' + esc(centerBottom) + '</div>' : '') +
      '</div></div>';
  }

  function page(body, meta) {
    return '<section class="sr-page"><style>' + CSS + '</style>' + body +
      '<div class="sr-foot"><span>رفيق الأستاذ — تحليل نتائج ' + esc(meta.subject || '') + ' · ' + esc(meta.term || '') +
      '</span><span>صفحة <span class="num">__PAGE__/__TOTAL__</span></span></div></section>';
  }
  function head(meta, title, subtitle) {
    return '<div class="sr-head"><div class="sr-republic">الجمهورية الجزائرية الديمقراطية الشعبية</div>' +
      '<div class="sr-title">' + esc(title) + '</div>' +
      '<div class="sr-sub">' + esc(subtitle || '') + '</div></div>' +
      '<div class="sr-meta"><span>' + esc(meta.schoolName || '') + (meta.teacherName ? ' · الأستاذ: ' + esc(meta.teacherName) : '') +
      '</span><span>السنة الدراسية: ' + num(meta.schoolYear || '') + ' · ' + esc(meta.term || '') + '</span></div>';
  }
  function card(value, label, caption, cls) {
    return '<div class="sr-card ' + (cls || '') + '"><div class="v">' + num(value) + '</div><div class="l">' +
      esc(label) + '</div>' + (caption ? '<div class="c">' + esc(caption) + '</div>' : '') + '</div>';
  }

  function coverPage(data) {
    var meta = data.meta, o = data.overall;
    var title = 'تحليل نتائج ' + (meta.term || 'الفصل') + ' في مادة ' + (meta.subject || '');
    var body = head(meta, title, meta.allGroups ? 'التقرير الشامل لجميع الأقسام' : 'تقرير قسم: ' + (data.analyses[0] ? bidi(data.analyses[0].groupName) : ''));
    body += '<div class="sr-cards">' +
      card(data.analyses.length, 'عدد الأقسام', '', 'navy') +
      card(o.rows.length, 'عدد التلاميذ', o.completeCount + ' بمعدلات مكتملة') +
      card(o.average, 'المتوسط العام', 'من 20', 'gold') +
      card(o.successRate + '%', 'نسبة 10 فأكثر', o.passed + ' من ' + o.completeCount + ' مكتمل') +
      '</div>';
    body += '<div class="sr-h">تقديم</div><p class="sr-p">يعرض هذا التقرير تحليلًا إحصائيًا وتربويًا لنتائج ' +
      esc(meta.term || 'الفصل') + ' في مادة ' + esc(meta.subject || '') + ' للسنة الدراسية ' + num(meta.schoolYear || '') +
      '، اعتمادًا على ' + num(o.completeCount) + ' معدلًا مكتملًا من أصل ' + num(o.rows.length) + ' تلميذًا موزعين على ' +
      num(data.analyses.length) + ' قسمًا. بلغ المتوسط العام ' + num(o.average) + '/20، وحقق ' + num(o.passed) +
      ' تلميذًا معدل 10 فأكثر بنسبة ' + num(o.successRate + '%') + '، بينما يحتاج ' + num(o.failed) +
      ' تلميذًا دون المعدل إلى متابعة ومعالجة. يقدّم التقرير لكل قسم مؤشراته وتوزيع معدلاته ومكونات تقويمه، ' +
      'ثم قائمة المتفوقين والمتابعة والحالات الخاصة وقراءة تربوية وتوصيات عملية قبل مجلس القسم.</p>';
    if (meta.formula) {
      body += '<div class="sr-h">قاعدة حساب المعدل</div><div class="sr-formula">' + esc(meta.formula.text || '') +
        (meta.formula.latin ? '<div class="latin">' + esc(meta.formula.latin) + '</div>' : '') + '</div>';
    }
    if (o.missingCount) {
      body += '<div class="sr-warn">تنبيه: توجد ' + num(o.missingCount) +
        ' حالة بعلامات ناقصة؛ لم تُحسب صفرًا واستُبعدت من المتوسطات والنسب حتى تكتمل علاماتها، وتظهر في صفحات الحالات الخاصة.</div>';
    }
    body += '<div class="sr-h">محتويات التقرير</div><ul class="sr-list">' +
      (data.levels && data.levels.length > 1 ? '<li>مقارنة المستويات بالدوائر النسبية.</li>' : '') +
      '<li>صفحة تحليل لكل قسم: مؤشرات، توزيع المعدلات، مكونات التقويم، ودائرة الفئات.</li>' +
      '<li>صفحة المتفوقين والمتابعة دون 10 والحالات الخاصة والقراءة التربوية والتوصيات.</li></ul>';
    if (meta.sourceLabel) body += '<p class="sr-p" style="color:' + MUTED + ';font-size:13px">مصدر البيانات: ' + esc(meta.sourceLabel) + '</p>';
    return page(body, meta);
  }

  function levelsPages(data) {
    var meta = data.meta;
    var entries = [{ label: 'المادة كاملة', analysis: data.overall }].concat(data.levels || []);
    var body = head(meta, 'مقارنة المستويات', 'دوائر نسبية: نسبة 10 فأكثر وتوزيع المعدلات');
    body += '<div class="sr-h">نسبة التلاميذ الحاصلين على 10 فأكثر</div><div class="sr-donuts">';
    entries.forEach(function (e) {
      var a = e.analysis;
      body += '<div class="sr-donut">' + donut([
        { value: a.passed, color: TEAL }, { value: a.failed, color: '#d95f59' }
      ], a.successRate + '%', a.passed + ' من ' + a.completeCount, 140) +
        '<div class="cap">' + esc(e.label) + '<br>المتوسط ' + num(a.average) + '</div></div>';
    });
    body += '</div><div class="sr-h">توزيع المعدلات على الفئات الواسعة</div><div class="sr-donuts">';
    entries.forEach(function (e) {
      var a = e.analysis, bands = wideBands(a);
      body += '<div class="sr-donut">' + donut(bands.map(function (b) { return { value: b.count, color: b.color }; }),
        a.average, 'المتوسط', 140) + '<div class="cap">' + esc(e.label) + '</div></div>';
    });
    body += '</div><div class="sr-legend" style="text-align:center">' +
      wideBands(data.overall).map(function (b) {
        return '<span class="sr-dot" style="background:' + b.color + '"></span>' + esc(b.label) + '&nbsp;&nbsp;';
      }).join('') + '</div>';
    var pages = [];
    if (data.comparison && data.comparison.length) {
      var ranking = '<div class="sr-h">ترتيب الأقسام حسب المتوسط</div>' +
        '<table class="sr-table"><colgroup><col style="width:10%"><col style="width:34%"><col style="width:14%"><col style="width:14%"><col style="width:14%"><col style="width:14%"></colgroup>' +
        '<tr><th>الترتيب</th><th>القسم</th><th>التلاميذ</th><th>المتوسط</th><th>الوسيط</th><th>نسبة 10 فأكثر</th></tr>';
      data.comparison.forEach(function (row, i) {
        ranking += '<tr' + (i % 2 ? ' class="alt"' : '') + '><td>' + num(i + 1) + '</td><td class="name">' + esc(bidi(row.groupName)) +
          '</td><td>' + num(row.count) + '</td><td>' + num(row.average) + '</td><td>' + num(row.median) +
          '</td><td>' + num(row.successRate + '%') + '</td></tr>';
      });
      ranking += '</table>';
      /* دمج الترتيب في صفحة المستويات إن اتسعت، وإلا صفحة تتمة ممتلئة */
      var donutRows = Math.ceil(entries.length / 4);
      var used = 150 + donutRows * 400 + 40;
      if (used + 70 + (data.comparison.length + 1) * 34 <= 1040) {
        body += ranking;
      } else {
        pages.push(page(body, meta));
        body = head(meta, 'ترتيب الأقسام حسب المتوسط', 'مقارنة المستويات — تتمة') + ranking;
      }
    }
    pages.push(page(body, meta));
    return pages;
  }

  function groupPages(data, analysis, rank) {
    var meta = data.meta, a = analysis;
    var body = head(meta, 'تحليل قسم: ' + bidi(a.groupName),
      (meta.subject || '') + ' · ' + (meta.term || '') + (rank ? ' · الترتيب ' + rank + ' من ' + data.analyses.length + ' حسب المتوسط' : ''));
    body += '<div class="sr-cards">' +
      card(a.rows.length, 'التلاميذ', a.completeCount + ' مكتمل', 'navy') +
      card(a.average, 'المتوسط', 'من 20', 'gold') +
      card(a.successRate + '%', 'نسبة 10 فأكثر', a.passed + ' من ' + a.completeCount) +
      card(a.median, 'الوسيط', 'الانحراف ' + a.deviation) + '</div>';
    body += '<div class="sr-cards">' +
      card(a.highest, 'أعلى معدل', '', 'gold') +
      card(a.lowest, 'أدنى معدل', '', 'red') +
      card(a.failed, 'دون 10', 'يحتاجون متابعة', 'red') +
      card(a.missingCount, 'حالات ناقصة', 'مستبعدة من المعدل') + '</div>';

    var maxCount = Math.max.apply(null, a.distribution.map(function (b) { return b.count; }).concat([1]));
    body += '<div class="sr-h">توزيع المعدلات على الفئات</div><table class="sr-dist-table" style="width:100%;max-width:100%;table-layout:fixed;border-collapse:collapse"><tr>';
    a.distribution.forEach(function (b) {
      body += '<td style="vertical-align:bottom;text-align:center;height:150px;border-bottom:2px solid #cbdbe6;padding:0 4px">' +
        '<div style="font-size:15px;font-weight:900;color:' + NAVY + '">' + num(b.count) + '</div>' +
        '<div style="width:64%;margin:4px auto 0;border-radius:6px 6px 0 0;height:' +
        Math.max(2, Math.round(b.count / maxCount * 112)) + 'px;background:' + b.color + '"></div></td>';
    });
    body += '</tr><tr>' + a.distribution.map(function (b) {
      return '<td style="text-align:center;font-size:11.5px;color:' + MUTED + ';font-weight:700;padding:6px 2px;line-height:1.5">' + esc(b.label) + '</td>';
    }).join('') + '</tr></table>';
    body += '<table class="sr-table sr-dist-table"><colgroup><col style="width:9%">' + a.distribution.map(function(){return '<col>';}).join('') + '</colgroup><tr><th>الفئة</th>' + a.distribution.map(function (b) {
      return '<td>' + esc(b.label) + '</td>';
    }).join('') + '</tr><tr><th>العدد</th>' + a.distribution.map(function (b) {
      return '<td>' + num(b.count) + '</td>';
    }).join('') + '</tr><tr><th>النسبة</th>' + a.distribution.map(function (b) {
      return '<td>' + num(b.percent + '%') + '</td>';
    }).join('') + '</tr></table>';

    /* مكونات التقويم والفئات في صفحة التحليل نفسها بدل صفحة نصف فارغة */
    body += '<div class="sr-flex"><div style="flex:1.25"><div class="sr-h">مكونات التقويم</div>';
    a.components.forEach(function (c) {
      var v = c.averageValue === null || c.averageValue === undefined ? 0 : c.averageValue;
      body += '<div class="sr-bar-row"><div class="lab">' + esc(c.label) + '</div><div class="sr-bar-track">' +
        '<div class="sr-bar-fill" style="width:' + Math.round(v / 20 * 100) + '%;background:' +
        (c.key === 'average' ? NAVY : TEAL) + '"></div></div><div class="val">' + num(c.average) + '/20 · ' + num(c.count) + '</div></div>';
    });
    body += '</div><div style="flex:.85"><div class="sr-h">الفئات الواسعة</div>';
    var bands = wideBands(a);
    body += donut(bands.map(function (b) { return { value: b.count, color: b.color }; }), a.average, 'المتوسط', 150);
    body += '<div class="sr-legend">' + bands.map(function (b) {
      return '<div><span class="sr-dot" style="background:' + b.color + '"></span>' + esc(b.label) +
        ': <b>' + num(b.count) + '</b> (' + num(pct(b.count, a.completeCount) + '%') + ')</div>';
    }).join('') + '</div></div></div>';
    return [page(body, meta)];
  }

  function studentTable(rows, startIndex) {
    var html = '<table class="sr-table"><colgroup><col style="width:6%"><col style="width:30%"><col style="width:11%"><col style="width:11%"><col style="width:11%"><col style="width:11%"><col style="width:11%"><col style="width:9%"></colgroup><tr><th>#</th><th>التلميذ</th><th>المستمر</th><th>التطبيقي</th><th>الشفهي</th><th>الفرض</th><th>الاختبار</th><th>المعدل</th></tr>';
    if (!rows.length) html += '<tr><td colspan="8">لا توجد حالات.</td></tr>';
    rows.forEach(function (r, i) {
      html += '<tr' + (i % 2 ? ' class="alt"' : '') + '><td>' + num(startIndex + i + 1) + '</td><td class="name">' +
        esc(r.name) + '</td><td>' + num(r.continuous) + '</td><td>' + num(r.practical) + '</td><td>' + num(r.oral) + '</td><td>' +
        num(r.test) + '</td><td>' + num(r.exam) + '</td><td><b>' + num(r.appAverage) + '</b></td></tr>';
    });
    return html + '</table>';
  }

  function readingOf(a) {
    var strengths = [], weaknesses = [], recommendations = [];
    var rate = Number(a.successRate);
    if (rate >= 80) strengths.push('نسبة 10 فأكثر مرتفعة (' + a.successRate + '%).');
    else if (rate >= 60) strengths.push('أغلبية التلاميذ فوق المعدل (' + a.successRate + '%).');
    if (Number(a.average) >= 12) strengths.push('متوسط القسم جيد (' + a.average + '/20).');
    var comps = a.components.filter(function (c) { return c.key !== 'average' && c.averageValue !== null; });
    var best = comps.slice().sort(function (x, y) { return y.averageValue - x.averageValue; })[0];
    var worst = comps.slice().sort(function (x, y) { return x.averageValue - y.averageValue; })[0];
    if (best) strengths.push('أقوى مكونات التقويم: ' + best.label + ' بمتوسط ' + best.average + '/20.');
    if (a.failed) weaknesses.push(a.failed + ' تلميذًا دون 10 يحتاجون معالجة ومتابعة فردية.');
    if (worst && worst.averageValue < 10) weaknesses.push('أدنى مكونات التقويم: ' + worst.label + ' بمتوسط ' + worst.average + '/20.');
    if (Number(a.deviation) > 3) weaknesses.push('تفاوت ملحوظ بين المعدلات (انحراف معياري ' + a.deviation + ').');
    if (a.missingCount) weaknesses.push(a.missingCount + ' حالة ناقصة لم تدخل في المعدلات.');
    if (!strengths.length) strengths.push('لا نقاط قوة بارزة في هذه النتائج بعد.');
    if (!weaknesses.length) weaknesses.push('لا نقاط ضعف بارزة؛ النتائج متوازنة عمومًا.');
    var borderline = (a.completeRows || []).filter(function (r) { return r.average >= 9 && r.average < 10; }).length;
    if (borderline) recommendations.push('دعم مركّز للحالات الحدّية بين 9 و10 (' + borderline + ') قد ينقلها إلى النجاح.');
    if (worst) recommendations.push('إعادة معالجة المفاهيم المرتبطة بـ«' + worst.label + '» بأنشطة قصيرة متدرجة.');
    if (a.failed) recommendations.push('حصص معالجة قصيرة لقائمة المتابعة مع تقويم تكويني بعد كل حصة.');
    recommendations.push('أنشطة إثرائية للمتفوقين الخمسة للحفاظ على دافعيتهم.');
    if (a.missingCount) recommendations.push('استكمال العلامات الناقصة قبل مجلس القسم حتى لا تُظلم الحالات الخاصة.');
    return { strengths: strengths, weaknesses: weaknesses, recommendations: recommendations };
  }

  function followupPages(data, analysis) {
    var meta = data.meta, a = analysis;
    var borderline = (a.completeRows || []).filter(function (r) { return r.average >= 9 && r.average < 10; });
    var below = a.belowTen || [];
    var reading = readingOf(a);
    /* كتل بمقادير ارتفاع تقريبية تُحزم في أقل صفحات ممتلئة دون قص الأسفل؛
       قائمة المتابعة قابلة للتقسيم فتملأ ما تبقى من الصفحة قبل الانتقال */
    var top = a.topStudents || [];
    var pages = [], body = '', used = 0, usable = 870;
    function addBlock(h, html) {
      if (body && used + h > usable) { pages.push(body); body = ''; used = 0; }
      body += html; used += h;
    }
    addBlock(34 + (Math.max(top.length, 1) + 1) * 29,
      '<div class="sr-h">المتفوقون الخمسة</div>' + studentTable(top, 0));
    if (!below.length) {
      addBlock(34 + 2 * 29,
        '<div class="sr-h">قائمة المتابعة دون 10 (0)</div>' + studentTable([], 0));
    }
    var belowDone = 0;
    while (belowDone < below.length) {
      var capacity = Math.floor((usable - used - 62) / 29);
      if (capacity < 2 && body) { pages.push(body); body = ''; used = 0; continue; }
      var take = Math.max(1, Math.min(capacity, below.length - belowDone));
      var chunk = below.slice(belowDone, belowDone + take);
      body += '<div class="sr-h">' + (belowDone ? 'تتمة قائمة المتابعة دون 10' : 'قائمة المتابعة دون 10 (' + num(below.length) + ')') +
        '</div>' + studentTable(chunk, belowDone);
      used += 62 + take * 29;
      belowDone += take;
      if (belowDone < below.length) { pages.push(body); body = ''; used = 0; }
    }
    var special = '<div class="sr-h">حالات خاصة قبل مجلس القسم</div>';
    var specialH = 34;
    if ((a.reviewRows || []).length) {
      var shown = a.reviewRows.slice(0, 8);
      special += '<table class="sr-table"><colgroup><col style="width:45%"><col style="width:55%"></colgroup><tr><th>التلميذ</th><th>العلامات الناقصة</th></tr>' +
        shown.map(function (r, i2) {
          return '<tr' + (i2 % 2 ? ' class="alt"' : '') + '><td class="name">' + esc(r.name) + '</td><td>' +
            esc((r.missing || []).join('، ')) + '</td></tr>';
        }).join('') + '</table>';
      specialH += (shown.length + 1) * 29;
      if (a.reviewRows.length > 8) {
        special += '<p class="sr-p" style="font-size:13px">و' + num(a.reviewRows.length - 8) + ' حالة ناقصة أخرى في قائمة المراجعة داخل التطبيق.</p>';
        specialH += 28;
      }
    } else {
      special += '<div class="sr-note">لا توجد علامات ناقصة في هذا القسم.</div>';
      specialH += 50;
    }
    special += '<div class="sr-note">الحالات الحدّية بين 9 و10: <b>' + num(borderline.length) +
      '</b> — دعم مركّز قبل نهاية الفصل قد يغيّر نتيجتها في مجلس القسم.</div>';
    addBlock(specialH + 54, special);

    var readingHtml = '<div class="sr-h">القراءة التربوية والتوصيات</div><div class="sr-flex">' +
      '<div style="flex:1"><b>نقاط القوة</b><ul class="sr-list">' +
      reading.strengths.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div>' +
      '<div style="flex:1"><b>نقاط الضعف</b><ul class="sr-list">' +
      reading.weaknesses.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div></div>' +
      '<b>توصيات</b><ul class="sr-list">' +
      reading.recommendations.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
    addBlock(55 + Math.max(reading.strengths.length, reading.weaknesses.length) * 42 +
      reading.recommendations.length * 25, readingHtml);
    if (body) pages.push(body);
    return pages.map(function (content, idx) {
      return page(head(meta,
        (idx ? 'تتمة المتابعة والقراءة: ' : 'المتفوقون والمتابعة: ') + bidi(a.groupName),
        (meta.subject || '') + ' · ' + (meta.term || '')) + content, meta);
    });
  }

  function signed(value, suffix) {
    if (value === null || value === undefined) return '—';
    return (value > 0 ? '+' : '') + value + (suffix || '');
  }
  function buildTermComparisonPages(data) {
    var meta = data.meta || {}, c = data.comparison || {};
    var body = head(meta, 'التحليل المقارن لنتائج الفصول',
      (meta.groupName ? bidi(meta.groupName) : 'جميع الأقسام') + ' · ' + (meta.subject || '') + ' · ' +
      (c.previousTerm || '') + ' ← ' + (meta.term || ''));
    body += '<div class="sr-cards">' +
      card(c.current ? c.current.average : '—', 'المتوسط الحالي', 'من 20', 'gold') +
      card(c.previous ? c.previous.average : '—', 'متوسط الفصل السابق', (c.previous ? c.previous.count : 0) + ' معدلًا مكتملًا', 'navy') +
      card(c.current && c.current.successRate !== null ? c.current.successRate + '%' : '—', 'نسبة النجاح الحالية', '', '') +
      card(c.previous && c.previous.successRate !== null ? c.previous.successRate + '%' : '—', 'نسبة نجاح الفصل السابق', '', '') +
      '</div>';
    body += '<div class="sr-note">فرق المتوسط: <b>' + num(signed(c.averageDelta)) +
      '</b> · فرق نسبة النجاح: <b>' + num(signed(c.successRateDelta, '%')) +
      '</b> · الوسيط: ' + num(c.previous ? c.previous.median : '—') + ' ← ' +
      num(c.current ? c.current.median : '—') + '</div>';
    body += '<div class="sr-h">توزيع المعدلات على الفئات</div>' +
      '<table class="sr-table"><tr><th>فئة المعدلات</th><th>' + esc(c.previousTerm || 'الفصل السابق') +
      '</th><th>' + esc(meta.term || 'الفصل الحالي') + '</th><th>الفرق</th></tr>' +
      (c.distribution || []).map(function (b, i) {
        return '<tr' + (i % 2 ? ' class="alt"' : '') + '><td class="name">' + esc(b.label) +
          '</td><td>' + num(b.previousCount) + ' · ' + num(b.previousPercent + '%') +
          '</td><td>' + num(b.currentCount) + ' · ' + num(b.currentPercent + '%') +
          '</td><td>' + num(signed(b.percentDelta, '%')) + '</td></tr>';
      }).join('') + '</table>';
    var verdict = c.averageDelta === null || c.averageDelta === undefined
      ? 'لا تكفي البيانات للحكم على التقدم أو التراجع بعد.'
      : c.averageDelta > 0
        ? 'تقدم المتوسط العام مقارنة بالفصل السابق؛ حافظ على المعالجة والدعم اللذين أثمرا هذا التقدم.'
        : c.averageDelta < 0
          ? 'تراجع المتوسط العام مقارنة بالفصل السابق؛ ركّز المعالجة على الفئات والمكونات الأدنى قبل مجلس القسم.'
          : 'استقر المتوسط العام مقارنة بالفصل السابق؛ الدعم المركّز للحالات الحدّية قد يرفعه.';
    body += '<div class="sr-h">قراءة مقارنة</div><p class="sr-p">' + esc(verdict) + '</p>';
    return [page(body, meta).replace('__PAGE__', '1').replace('__TOTAL__', '1')];
  }

  function buildReportPages(data) {
    var pages = [coverPage(data)];
    if (data.meta.allGroups && data.levels && data.levels.length > 1) pages = pages.concat(levelsPages(data));
    var rankByGroup = {};
    (data.comparison || []).forEach(function (row, i) { rankByGroup[row.groupName] = i + 1; });
    data.analyses.forEach(function (analysis) {
      pages = pages.concat(groupPages(data, analysis, rankByGroup[analysis.groupName]));
      pages = pages.concat(followupPages(data, analysis));
    });
    var total = pages.length;
    return pages.map(function (html, i) {
      return html.replace('__PAGE__', String(i + 1)).replace('__TOTAL__', String(total));
    });
  }

  var api = { buildReportPages: buildReportPages, buildTermComparisonPages: buildTermComparisonPages, wideBands: wideBands, donut: donut, escapeHtml: esc };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantStatisticsReport = api;
})(typeof window !== 'undefined' ? window : globalThis);
