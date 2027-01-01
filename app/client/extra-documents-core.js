(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TeacherAssistantExtraDocuments = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  // مطبوعات جمالية مضمّنة: الهوية تُرسم برمجيًا (SVG/CSS) لكل مادة وسنة،
  // والجداول والنصوص يبنيها التطبيق بدقة فوقها فلا تتشوه الكلمات والتواريخ.
  // تعمل دون إنترنت ولا تضيف صورًا ثقيلة إلى التطبيق.

  const DOCUMENTS = [
    { key: 'cover', label: 'واجهة دفتر الأستاذ', icon: '▣', landscape: false },
    { key: 'timetable', label: 'استعمال الزمن الأسبوعي', icon: '▦', landscape: true },
    { key: 'assessment', label: 'رزنامة التقويم البيداغوجي', icon: '◷', landscape: false },
    { key: 'holidays', label: 'العطل المدرسية والمناسبات', icon: '✦', landscape: false },
    { key: 'dailyBlank', label: 'صفحة كراس يومي فارغة', icon: '▤', landscape: true },
  ];

  const NATIONAL_OCCASIONS = [
    { name: 'ذكرى اندلاع الثورة التحريرية', date: '1 نوفمبر' },
    { name: 'ذكرى مظاهرات 11 ديسمبر 1960', date: '11 ديسمبر' },
    { name: 'عيد النصر', date: '19 مارس' },
    { name: 'عيد العمال', date: '1 ماي' },
    { name: 'عيد الاستقلال والشباب', date: '5 جويلية' },
  ];
  const DEFAULT_RELIGIOUS = [
    { name: 'المولد النبوي الشريف', hijri: '', gregorian: '' },
    { name: 'رأس السنة الهجرية', hijri: '', gregorian: '' },
    { name: 'عاشوراء', hijri: '', gregorian: '' },
    { name: 'عيد الفطر', hijri: '', gregorian: '' },
    { name: 'عيد الأضحى', hijri: '', gregorian: '' },
  ];
  const EDUCATIONAL_OCCASIONS = ['اليوم العالمي للغة العربية', 'اليوم العالمي للبيئة', 'اليوم العالمي للمعلم', 'اليوم العالمي للمرأة', 'اليوم العالمي للإنترنت / السلامة الرقمية', 'مناسبات تربوية أخرى تعتمدها المؤسسة'];
  const TERMS = ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'];
  const DAYS = [
    { key: 'sunday', label: 'الأحد' }, { key: 'monday', label: 'الإثنين' },
    { key: 'tuesday', label: 'الثلاثاء' }, { key: 'wednesday', label: 'الأربعاء' },
    { key: 'thursday', label: 'الخميس' },
  ];

  function text(v) { return String(v ?? '').trim(); }
  function esc(v) {
    return String(v ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  }
  // عزل ثنائي الاتجاه من اليمين (RLI) حتى لا تنقلب الأسماء العربية داخل المطبوع
  function bidi(v) { return '\u2067' + text(v) + '\u2069'; }

  const THEMES = [
    { match: /معلوماتية|إعلام آلي|حاسوب/, name: 'informatics', deep: '#0b2a5b', main: '#1256a0', soft: '#e3eefb', accent: '#1b9aaa', motif: '</>' },
    { match: /رياضيات/, name: 'math', deep: '#2d1b69', main: '#5b3df0', soft: '#ece7fd', accent: '#f59e0b', motif: '∑' },
    { match: /عربية|فرنسية|إنجليزية|ألمانية|إسبانية|إيطالية|أمازيغية|لغة/, name: 'languages', deep: '#064e4a', main: '#0e7c74', soft: '#e0f2f1', accent: '#eab308', motif: 'ض' },
    { match: /فيزياء|كيمياء|علوم طبيعية|بيولوجيا|علوم/, name: 'science', deep: '#14532d', main: '#1d7a44', soft: '#e4f4e9', accent: '#0ea5e9', motif: '⚗' },
    { match: /تاريخ|جغرافيا|اجتماعيات|فلسفة|إسلامية|مدنية/, name: 'social', deep: '#5b3413', main: '#9a5b1e', soft: '#f7ecdd', accent: '#b91c1c', motif: '◉' },
    { match: /رسم|موسيقى|فنية|تشكيلية/, name: 'arts', deep: '#5b1039', main: '#a21c5e', soft: '#fbe7f0', accent: '#f59e0b', motif: '✿' },
    { match: /رياضة|بدنية/, name: 'sport', deep: '#5b2103', main: '#c2510a', soft: '#fdeedd', accent: '#15803d', motif: '●' },
  ];
  const DEFAULT_THEME = { name: 'general', deep: '#12284b', main: '#1d4e89', soft: '#e6eef8', accent: '#0e7c74', motif: '✦' };

  function identityFor(subject, schoolYear, color) {
    const base = THEMES.find((t) => t.match.test(text(subject))) || DEFAULT_THEME;
    // بذرة السنة تغيّر مواضع الزخرفة قليلًا كل سنة دون تغيير الهوية
    const seed = [...text(schoolYear)].reduce((a, c) => a + c.charCodeAt(0), 0) % 40;
    if (color === false) return { ...base, seed, deep: '#222222', main: '#444444', soft: '#f0f0f0', accent: '#666666', mono: true };
    return { ...base, seed, mono: false };
  }

  function normalizeExtraDocuments(value) {
    const source = value && typeof value === 'object' ? value : {};
    const councils = (Array.isArray(source.councils) ? source.councils : [])
      .filter((c) => c && typeof c === 'object')
      .map((c, i) => ({
        id: c.id ?? `council-${i}`,
        term: TERMS.includes(text(c.term)) ? text(c.term) : TERMS[0],
        classes: text(c.classes), date: text(c.date), notes: text(c.notes),
      }));
    const saved = Array.isArray(source.religious) ? source.religious : [];
    const religious = DEFAULT_RELIGIOUS.map((d) => {
      const hit = saved.find((r) => text(r?.name) === d.name) || {};
      return { name: d.name, hijri: text(hit.hijri), gregorian: text(hit.gregorian) };
    });
    return { councils, religious };
  }

  function fmtDate(iso) {
    const m = text(iso).match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (!m) return text(iso);
    const months = ['جانفي', 'فيفري', 'مارس', 'أفريل', 'ماي', 'جوان', 'جويلية', 'أوت', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
    return `${Number(m[3])} ${months[Number(m[2]) - 1]} ${m[1]}`;
  }
  function periodText(p) {
    if (!p) return '..............................';
    return `من ${fmtDate(p.start)} إلى ${fmtDate(p.end)}`;
  }
  function stageLabel(stage) {
    return { primary: 'التعليم الابتدائي', middle: 'التعليم المتوسط', high: 'التعليم الثانوي' }[text(stage)] || text(stage);
  }
  // طور الوثيقة من المادة النشطة (profile.stage مرآتها)؛ الابتدائي
  // وحده يغيّر الشكل، والمتوسط والثانوي كما كانا حرفيًا.
  function docStage(d) { return text(d?.stage || d?.profile?.stage); }
  function isPrimaryDoc(d) { return docStage(d) === 'primary'; }
  function primaryShiftLabel(d) { return d?.primaryShift === 'double' ? 'دوامان' : 'دوام واحد'; }
  // أعمدة جدول التوقيت المطبوع: عمود 09:00-10:00 الفارغ قرار
  // ثانوي (ويبقى للمتوسط كما كان) ولا يظهر في الابتدائي أبدًا؛
  // أعمدة الابتدائي حصصه الفعلية 45د أو افتراضيات دوامه.
  function timetableTimes(slots, stage, shift) {
    const found = [...new Set((slots || []).map((x) => `${text(x.start)}-${text(x.end)}`))].filter((t) => /\d{2}:\d{2}-\d{2}:\d{2}/.test(t));
    if (stage === 'primary') {
      if (found.length) return found.sort();
      return (shift === 'double'
        ? ['08:00-08:45', '08:45-09:30', '09:30-10:15', '10:20-11:05', '11:05-11:50', '11:50-12:35', '12:40-13:25', '13:25-14:10', '14:10-14:55', '15:00-15:45', '15:45-16:30', '16:30-17:15']
        : ['08:00-08:45', '08:45-09:30', '09:45-10:30', '10:30-11:15', '13:00-13:45', '13:45-14:30', '14:45-15:30', '15:30-16:15']);
    }
    if (!found.includes('09:00-10:00')) found.push('09:00-10:00');
    return found.sort();
  }

  // زخرفة دوائر/نقاط مضمّنة خفيفة بمواضع من بذرة السنة
  function decoration(id, flip) {
    const s = id.seed;
    const nodes = [[30 + s, 26], [120 + s, 14], [210 - s, 34], [90 + s, 52], [260 - s, 18]]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4" fill="${id.accent}"/><circle cx="${x}" cy="${y}" r="9" fill="none" stroke="${id.main}" stroke-width="1.4" opacity=".55"/>`).join('');
    const lines = `<path d="M0 ${44 + s / 2} H${90 + s} L${130 + s} 22 H300" fill="none" stroke="${id.main}" stroke-width="1.6" opacity=".5"/><path d="M0 66 H${60 + s} L${100 + s} 40 H300" fill="none" stroke="${id.accent}" stroke-width="1.2" opacity=".45"/>`;
    return `<svg width="300" height="78" viewBox="0 0 300 78" style="display:block;${flip ? 'transform:scaleX(-1);' : ''}" aria-hidden="true">${lines}${nodes}</svg>`;
  }

  function page(id, title, subtitle, body, landscape) {
    const h = landscape ? 785 : 1136; // نسبة أبعاد A4 بهامش طباعة 4mm لملء الصفحة طولًا وعرضًا
    return `<div dir="rtl" style="position:relative;box-sizing:border-box;width:100%;min-height:${h}px;background:#fff;color:#16233a;font-family:'Tajawal',Arial,sans-serif;line-height:1.8;padding:16px 20px 24px;overflow:hidden;border:2px solid ${id.deep};border-radius:14px">
      <div style="position:absolute;top:0;right:0;opacity:.9">${decoration(id, false)}</div>
      <div style="position:absolute;bottom:0;left:0;opacity:.75">${decoration(id, true)}</div>
      <div style="position:relative;text-align:center;margin-bottom:12px">
        <div style="display:inline-block;background:${id.deep};color:#fff;font-weight:900;font-size:29px;line-height:1.9;padding:8px 46px 12px;border-radius:10px">${esc(title)}</div>
        ${subtitle ? `<div style="margin-top:8px"><span style="background:${id.main};color:#fff;font-weight:800;font-size:16px;line-height:1.9;padding:4px 28px 7px;border-radius:999px">${esc(subtitle)}</span></div>` : ''}
      </div>
      <div style="position:relative">${body}</div>
      <div style="position:absolute;bottom:10px;right:20px;left:20px;display:flex;justify-content:space-between;color:${id.main};font-size:12px;font-weight:700"><span>${esc(id.motif)}</span><span>رفيق الأستاذ</span></div>
    </div>`;
  }
  function table(id, headers, rows, widths, rowHeight, compact) {
    const thPad = compact ? '6px 6px 8px' : '9px 6px 11px';
    const tdPad = compact ? '5px 8px 7px' : '10px 8px 12px';
    const fs = compact ? '13.5px' : '15px';
    const th = headers.map((h, i) => `<th style="background:${id.deep};color:#fff;padding:${thPad};font-size:${fs};line-height:1.8;border:1px solid ${id.deep};${widths?.[i] ? `width:${widths[i]}` : ''}">${esc(h)}</th>`).join('');
    const trs = rows.map((r) => `<tr>${r.map((c) => `<td style="${rowHeight ? `height:${rowHeight}px;` : ''}border:1px solid #b9c6da;padding:${tdPad};font-size:${fs};line-height:1.8;vertical-align:middle">${c}</td>`).join('')}</tr>`).join('');
    return `<table style="width:100%;border-collapse:collapse;table-layout:fixed"><thead><tr>${th}</tr></thead><tbody>${trs}</tbody></table>`;
  }
  function sectionTitle(id, n, label, tight) {
    return `<div style="margin:${tight ? '9px 0 6px' : '14px 0 7px'}"><span style="background:${id.main};color:#fff;font-weight:900;font-size:${tight ? '15.5px' : '16px'};line-height:1.9;padding:5px 20px 8px;display:inline-block;border-radius:8px">${n} . ${esc(label)}</span></div>`;
  }
  const dots = '<span style="color:#8aa0bd">..............................</span>';
  function val(v) { return text(v) ? esc(bidi(v)) : dots; }

  function coverBody(id, d) {
    const p = d.profile || {};
    const levels = [...new Set((d.groups || []).map((g) => text(g.level || g.name)).filter(Boolean))].map((v) => bidi(v)).join('، ');
    const rows = [
      ['الطور', stageLabel(p.stage)],
      ...(isPrimaryDoc(d) ? [['نظام الدوام', primaryShiftLabel(d)]] : []),
      ['المادة', p.subject], ['المستوى / المستويات', levels],
      ['المؤسسة', p.schoolName], ['الولاية', p.wilaya], ['الرتبة', p.rank],
      ['الأستاذ(ة)', p.teacherName], ['المفتش(ة)', p.inspectorName],
    ].map(([k, v]) => [`<b style="color:${id.deep}">${esc(k)}</b>`, val(v)]);
    return `<div style="text-align:right;font-size:16.5px;line-height:2.25;margin-bottom:8px">
        <div>الجمهورية الجزائرية الديمقراطية الشعبية</div><div>وزارة التربية الوطنية</div>
        <div>مديرية التربية لولاية ${val(p.wilaya)}</div><div>${val(p.schoolName)}</div></div>
      <div style="text-align:center;margin:58px 0 10px"><div style="font-size:46px;line-height:1.7;font-weight:900;color:${id.deep}">الدفتر اليومي للأستاذ</div>
      <div style="font-size:34px;line-height:1.7;font-weight:900;color:${id.main};margin-top:8px">مادة ${text(p.subject) ? esc(bidi(p.subject)) : '................'}</div>
      <div style="margin-top:12px"><span style="background:${id.deep};color:#fff;font-weight:800;line-height:1.9;padding:5px 30px 8px;display:inline-block;border-radius:999px">الموسم الدراسي ${esc(p.schoolYear || '')}</span></div></div>
      <div style="margin-top:58px">${table(id, ['البيان', ''], rows, ['34%', '66%'], 54)}</div>`;
  }

  // اسم مادة مختصر لخلية الجدول المطبوع (الجولة د).
  const SHORT_LABELS = {
    'المعلوماتية': 'معلوماتية', 'الرياضيات': 'رياضيات', 'القانون': 'قانون', 'الفلسفة': 'فلسفة', 'الإعلام الآلي': 'معلوماتية',
    'اللغة العربية وآدابها': 'عربية', 'اللغة العربية': 'عربية',
    'اللغة الفرنسية': 'فرنسية', 'اللغة الإنجليزية': 'إنجليزية',
    'اللغة الإسبانية': 'إسبانية', 'اللغة الألمانية': 'ألمانية',
    'اللغة الأمازيغية': 'أمازيغية', 'التربية الإسلامية': 'إسلامية',
    'التربية البدنية والرياضية': 'بدنية', 'التربية الفنية': 'فنية',
    'العلوم الفيزيائية': 'فيزياء', 'علوم الطبيعة والحياة': 'علوم طبيعية',
    'الاقتصاد والمناجمنت': 'اقتصاد', 'التسيير المحاسبي والمالي': 'محاسبة',
    'التاريخ والجغرافيا': 'تاريخ/جغرافيا',
  };
  function subjectShortLabel(name) {
    const normalized = text(name);
    if (!normalized) return '';
    if (SHORT_LABELS[normalized]) return SHORT_LABELS[normalized];
    return normalized.replace(/^اللغة\s+/, '').replace(/^التربية\s+/, '')
      .replace(/\s+وآدابها$/, '');
  }
  // تمييز المادة بنمط إطار/تظليل يصمد في الأبيض والأسود، لا باللون وحده:
  // نمط ثابت لكل مادة من بصمة اسمها، والنص المختصر هو الأساس.
  const SUBJECT_PATTERNS = [
    'border:1.5px solid #333;background:#fff',
    'border:1.5px dashed #333;background:repeating-linear-gradient(45deg,#fff 0 5px,#eee 5px 7px)',
    'border:1.5px dotted #333;background:repeating-linear-gradient(-45deg,#fff 0 5px,#e8e8e8 5px 7px)',
    'border:3px double #333;background:#f4f4f4',
    'border:1.5px solid #333;background:repeating-linear-gradient(0deg,#fff 0 4px,#ececec 4px 6px)',
    'border:1.5px dashed #333;background:#fafafa',
  ];
  function subjectPattern(name) {
    const seed = [...text(name)].reduce((a, c) => a + c.charCodeAt(0), 0);
    return SUBJECT_PATTERNS[seed % SUBJECT_PATTERNS.length];
  }
  function subjectLabelHtml(name) {
    const label = subjectShortLabel(name);
    if (!label) return '';
    return `<div data-subject-label="${esc(label)}" style="display:inline-block;margin-top:3px;padding:1px 9px 3px;border-radius:999px;font-size:11.5px;font-weight:900;line-height:1.7;color:#222;${subjectPattern(name)}">${esc(bidi(label))}</div>`;
  }

  function timetableBody(id, d) {
    const p = d.profile || {};
    const slots = Array.isArray(d.timetable) ? d.timetable : [];
    const groupName = (gid) => { const g = (d.groups || []).find((x) => String(x.id) === String(gid)); return g ? (g.shortName || g.name) : ''; };
    const primary = isPrimaryDoc(d);
    const times = timetableTimes(slots, docStage(d), d.primaryShift);
    const cols = slots.length || primary ? times : ['08:00-09:00', '09:00-10:00', '10:00-11:00', '11:00-12:00', '13:30-14:30', '14:30-15:30', '15:30-16:30'];
    const rows = DAYS.map((day) => {
      const cells = cols.map((t) => {
        if (!primary && t === '09:00-10:00') return ''; // ثانوي/متوسط: فارغ دائمًا في المطبوع ولو كانت فيه حصة، دون حذفها من البيانات؛ الابتدائي بلا هذا العمود
        const [start, end] = t.split('-');
        const hit = slots.find((s) => text(s.day) === day.key && text(s.start) === start && text(s.end) === end);
        if (!hit) return '';
        // كل حصة تحمل مادتها مختصرة؛ الحصة بلا مادة للمادة الافتراضية.
        const sessionSubject = text(hit.subject) || text(d.defaultSubject) || text(p.subject);
        return `<b>${esc(bidi(groupName(hit.groupId)))}</b>${subjectLabelHtml(sessionSubject)}${text(hit.room) ? `<div style="font-size:12px;color:#52657f">${esc(bidi(hit.room))}</div>` : ''}`;
      });
      return [`<b style="color:${id.deep}">${day.label}</b>`, ...cells];
    });
    return `<div style="display:flex;gap:10px;margin-bottom:14px;font-size:15.5px;line-height:1.9">
        <div style="flex:1;background:${id.soft};border-radius:10px;padding:9px 14px">الأستاذ(ة): <b>${val(p.teacherName)}</b></div>
        <div style="flex:1;background:${id.soft};border-radius:10px;padding:9px 14px">المادة: <b>${val(p.subject)}</b></div>
        ${primary ? `<div style="flex:1;background:${id.soft};border-radius:10px;padding:9px 14px">الطور: <b>ابتدائي · ${primaryShiftLabel(d)}</b></div>` : ''}
        <div style="flex:1;background:${id.soft};border-radius:10px;padding:9px 14px">المؤسسة: <b>${val(p.schoolName)}</b></div></div>
      ${table(id, ['اليوم', ...cols.map((t) => t.replace('-', ' - '))], rows, null, primary ? 94 : (slots.length ? 99 : 92), primary && cols.length > 8)}
      ${slots.length ? '' : '<p style="text-align:center;color:#52657f;margin-top:8px;font-size:13px">لم يُدخل الجدول الأسبوعي بعد في التطبيق؛ تُركت الخانات فارغة للكتابة اليدوية.</p>'}`;
  }

  function assessmentBody(id, d) {
    const periods = (Array.isArray(d.pausePeriods) ? d.pausePeriods : []).filter((p) => p?.type === 'exams')
      .slice().sort((a, b) => text(a.start).localeCompare(text(b.start)));
    const examFor = (i) => periods[i] || null;
    const evalRows = [];
    const primary = isPrimaryDoc(d);
    TERMS.forEach((term, i) => {
      // الابتدائي بلا فرض: تقويم مستمر واختبار فصلي (منشور 522).
      evalRows.push([`<b style="color:${id.deep}">${term}</b>`, primary ? 'التقويم المستمر' : 'الفرض', dots, primary ? 'من 10' : '—']);
      evalRows.push(['', primary ? 'الاختبار الفصلي' : 'الاختبار', examFor(i) ? esc(periodText(examFor(i))) : dots, primary ? 'من 10' : '—']);
    });
    const councils = normalizeExtraDocuments(d.extraDocuments).councils;
    const councilRows = [];
    TERMS.forEach((term) => {
      const list = councils.filter((c) => c.term === term);
      if (!list.length) councilRows.push([`<b style="color:${id.deep}">${term}</b>`, dots, dots, '—']);
      list.forEach((c, i) => councilRows.push([
        i === 0 ? `<b style="color:${id.deep}">${term}</b>` : '',
        val(c.classes), c.date ? esc(fmtDate(c.date)) : dots, esc(c.notes) || '—',
      ]));
    });
    const cont = isPrimaryDoc(d)
      ? ['الأنشطة الصفية والمشاركة', 'الواجبات المنزلية', 'القراءة والإنتاج الشفوي والكتابي', 'الملاحظات الوصفية (السنة الأولى أ-د)', 'الملاحظات العامة']
      : ['الأنشطة الصفية والمشاركة', 'الواجبات المنزلية والمشاريع', 'العروض والبحوث', 'الأعمال التطبيقية والمخبرية', 'الملاحظات العامة'];
    const formative = ['تقويم قبلي', 'تقويم مرحلي', 'تقويم بعدي', 'تغذية راجعة وتصحيح المسار', 'ملاحظات'];
    const box = (title, items) => `<div style="flex:1;border:1.5px solid ${id.main};border-radius:12px;padding:10px 16px"><b style="color:${id.deep};font-size:16px">${title}</b>${items.map((i) => `<div style="margin-top:7px;font-size:13.5px;line-height:1.75">• ${i} : ${dots}</div>`).join('')}</div>`;
    return `${sectionTitle(id, 1, 'رزنامة التقويم البيداغوجي', true)}
      ${table(id, ['الفصل', 'نوع التقويم', 'التاريخ / الفترة', 'ملاحظات'], evalRows, ['20%', '22%', '38%', '20%'], 45, true)}
      ${sectionTitle(id, 2, 'مجالس الأقسام', true)}
      ${table(id, ['الفصل', 'الأقسام', 'تاريخ المجلس', 'ملاحظات'], councilRows, ['20%', '32%', '28%', '20%'], 45, true)}
      ${sectionTitle(id, 3, 'المراقبة المستمرة والتقويم التكويني', true)}
      <div style="display:flex;gap:14px">${box('المراقبة المستمرة', cont)}${box('التقويم التكويني', formative)}</div>
      <p style="margin-top:10px;font-size:12.5px;color:#52657f">ملاحظة: التواريخ والفترات قابلة للتغيير وفقًا للرزنامة الرسمية الصادرة عن وزارة التربية الوطنية.</p>`;
  }

  function holidaysBody(id, d) {
    const holidays = (Array.isArray(d.pausePeriods) ? d.pausePeriods : []).filter((p) => p?.type !== 'exams')
      .slice().sort((a, b) => text(a.start).localeCompare(text(b.start)));
    const names = ['عطلة الخريف', 'عطلة الشتاء', 'عطلة الربيع', 'عطلة الصيف'];
    const holidayRows = names.map((name, i) => {
      const hit = holidays.find((h) => text(h.name).includes(name.replace('عطلة ', ''))) || holidays[i];
      return [`<b>${name}</b>`, hit ? esc(periodText(hit)) : dots, 'جميع المناطق'];
    });
    const religious = normalizeExtraDocuments(d.extraDocuments).religious;
    return `${sectionTitle(id, 1, 'العطل المدرسية', true)}
      ${table(id, ['المناسبة', 'الفترة', 'المنطقة'], holidayRows, ['30%', '45%', '25%'], null, true)}
      ${sectionTitle(id, 2, 'المناسبات الوطنية', true)}
      ${table(id, ['المناسبة', 'التاريخ'], NATIONAL_OCCASIONS.map((o) => [esc(o.name), esc(o.date)]), ['65%', '35%'], null, true)}
      ${sectionTitle(id, 3, 'المناسبات الدينية', true)}
      ${table(id, ['المناسبة', 'التاريخ الهجري', 'التاريخ الميلادي'], religious.map((r) => [esc(r.name), val(r.hijri), r.gregorian ? esc(fmtDate(r.gregorian)) : dots]), ['40%', '30%', '30%'], null, true)}
      <p style="margin-top:8px;font-size:12.5px;color:#52657f">ملاحظة: التواريخ الدينية قابلة للتغيير حسب الرؤية الشرعية.</p>
      ${sectionTitle(id, 4, 'المناسبات التربوية والثقافية', true)}
      <div style="display:flex;flex-wrap:wrap;gap:8px">${EDUCATIONAL_OCCASIONS.map((o) => `<span style="background:${id.soft};border-radius:999px;padding:5px 16px 8px;font-size:13px;line-height:1.8;font-weight:700">• ${esc(o)}</span>`).join('')}</div>
      <p style="margin-top:10px;font-size:12.5px;color:#52657f">تنبيه مهم: تخضع تواريخ العطل والمناسبات للتحديث وفقًا للرزنامة الرسمية الصادرة عن وزارة التربية الوطنية.</p>`;
  }

  function dailyBlankBody(id, d) {
    // كراس التحضير/اليومي الابتدائي: تاريخ/توقيت/قسم/مادة/ميدان-
    // مقطع/سير النشاط/ملاحظات؛ غير الابتدائي كما كان.
    const primary = isPrimaryDoc(d || {});
    const headers = primary
      ? ['التاريخ', 'التوقيت', 'القسم', 'المادة', 'الميدان / المقطع', 'سير الحصة / النشاط', 'الملاحظات']
      : ['التاريخ', 'التوقيت', 'المستوى', 'المجال', 'الوحدة', 'سير الحصة', 'الملاحظات'];
    const row = headers.map(() => '<span style="display:block;border-bottom:1.5px dotted #9db4d2;height:28px"></span>');
    const rows = Array.from({ length: 14 }, () => row);
    return table(id, headers, rows, primary ? ['10%', '10%', '10%', '12%', '16%', '28%', '14%'] : ['11%', '11%', '11%', '13%', '13%', '27%', '14%'], null, true);
  }

  function buildDocument(kind, data, options) {
    const d = data || {};
    const doc = DOCUMENTS.find((x) => x.key === kind) || DOCUMENTS[0];
    const id = identityFor(d.profile?.subject, d.profile?.schoolYear, options?.color !== false);
    const year = text(d.profile?.schoolYear);
    // هوية وعنوان كل وثيقة بالمادة النشطة (profile.subject مرآتها).
    const subject = text(d.profile?.subject);
    const subjectYear = [isPrimaryDoc(d) ? 'التعليم الابتدائي' : '', subject ? `مادة ${subject}` : '', year].filter(Boolean).join(' · ');
    const bodies = {
      cover: () => page(id, 'واجهة دفتر الأستاذ', year, coverBody(id, d), false),
      timetable: () => page(id, 'استعمال الزمن الأسبوعي للأستاذ', isPrimaryDoc(d) ? `التعليم الابتدائي · ${primaryShiftLabel(d)} · الموسم الدراسي ${year}` : `الموسم الدراسي ${year}`, timetableBody(id, d), true),
      assessment: () => page(id, 'رزنامة التقويم البيداغوجي', subjectYear, assessmentBody(id, d), false),
      holidays: () => page(id, 'العطل المدرسية والمناسبات', subjectYear, holidaysBody(id, d), false),
      dailyBlank: () => page(id, isPrimaryDoc(d) ? 'كراس التحضير اليومي' : 'الكراس اليومي', subjectYear, dailyBlankBody(id, d), true),
    };
    return { html: bodies[doc.key](), landscape: doc.landscape, title: doc.label, identity: id.name };
  }

  return { DOCUMENTS, NATIONAL_OCCASIONS, DEFAULT_RELIGIOUS, TERMS, identityFor, normalizeExtraDocuments, buildDocument, fmtDate, subjectShortLabel, subjectPattern, timetableTimes, isPrimaryDoc, primaryShiftLabel };
});
