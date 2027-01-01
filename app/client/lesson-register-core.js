(function (root, factory) {
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root) root.TeacherAssistantLessonRegister = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';

  const SESSION_TYPES = [
    { key: 'theory', label: 'نظري' },
    { key: 'practical', label: 'تطبيقي' },
    { key: 'assessment', label: 'تقويم تحصيلي' },
    { key: 'holiday', label: 'عطلة' },
    { key: 'absence', label: 'غياب' },
  ];

  function text(value) { return String(value ?? '').trim(); }
  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>'"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[c]));
  }
  function normalize(value) {
    return text(value)
      .replace(/[ً-ٰٟ]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/^(الوحدة|الموضوع|المجال)\s*[:：-]?\s*/, '')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().toLowerCase();
  }
  function itemsList(value) {
    if (Array.isArray(value)) return value.map(text).filter(Boolean);
    return String(value ?? '').split(/\r?\n/).map((item) => item.replace(/^\s*(?:[•▪◦●◆\-–—]|\d+[.)])\s*/, '').trim()).filter(Boolean);
  }
  function sessionTypeOf(lesson) {
    const raw = text(lesson?.sessionType);
    if (SESSION_TYPES.some((t) => t.key === raw)) return raw;
    if (lesson?.holiday) return 'holiday';
    const topic = normalize(lesson?.topic);
    if (topic.includes('تقويم تحصيلي')) return 'assessment';
    if (topic.includes('تطبيقي')) return 'practical';
    return 'theory';
  }
  function sessionTypeLabel(lesson) {
    return SESSION_TYPES.find((t) => t.key === sessionTypeOf(lesson))?.label || 'نظري';
  }
  function isHolidayType(lesson) { const t = sessionTypeOf(lesson); return t === 'holiday' || t === 'absence'; }

  function pickText(source, keys) {
    for (const key of keys) { const value = text(source?.[key]); if (value) return value; }
    return '';
  }
  const DOMAIN_KEYS = ['domain', 'field', 'learningDomain', 'learningField', 'area', 'المجال', 'المجال التعلمي', 'الميدان'];
  const UNIT_KEYS = ['unit', 'unitTitle', 'unitName', 'parentUnit', 'الوحدة', 'المقطع', 'المقطع التعلمي'];
  const TITLE_KEYS = ['title', 'topic', 'name', 'lessonTitle', 'الموضوع', 'العنوان'];

  // تطبيع بنية التدرج مهما اختلفت أسماء حقول التحليل (خادم قديم أو جديد):
  // المجال في domain، الوحدة في title، الدرس في lessons[].title، دون خلط.
  // عنوان المجال التعلمي يرد فوق جدول وحداته في التدرجات الوزارية، وقد
  // يضعه التحليل في ملاحظات الوحدة أو عنوانها بدل حقل domain.
  function domainFromHeading(source) {
    const haystack = [source?.notes, source?.title, source?.domainHeading].map(text).join('\n');
    const match = haystack.match(/(?:المجال\s*(?:التعلمي|التعلّمي)?|الميدان)\s*[:：]\s*([^\n|•]+)/);
    return match ? text(match[1]).replace(/\s+/g, ' ') : '';
  }
  function normalizeProgression(progression) {
    if (!progression || typeof progression !== 'object') return progression;
    const rootDomain = pickText(progression, DOMAIN_KEYS) || domainFromHeading(progression);
    // توريث المجال للأمام: عنوان المجال يسبق وحداته، فالوحدة بلا مجال
    // ترث آخر مجال مذكور قبلها (أو مجال الجذر) دون اختراع مجال جديد.
    let inheritedDomain = rootDomain;
    const units = (Array.isArray(progression.units) ? progression.units : []).map((unit) => {
      const ownDomain = pickText(unit, DOMAIN_KEYS) || domainFromHeading(unit)
        || (Array.isArray(unit?.lessons) ? pickText(unit.lessons.find((l) => pickText(l, DOMAIN_KEYS)) || {}, DOMAIN_KEYS) : '');
      if (ownDomain) inheritedDomain = ownDomain;
      const domain = ownDomain || inheritedDomain;
      const unitTitle = pickText(unit, [...UNIT_KEYS, ...TITLE_KEYS]);
      const rawLessons = Array.isArray(unit?.lessons) ? unit.lessons : [];
      const lessons = rawLessons.map((lesson) => ({
        ...lesson,
        title: pickText(lesson, TITLE_KEYS) || unitTitle,
        domain: pickText(lesson, DOMAIN_KEYS) || domain,
        unit: pickText(lesson, UNIT_KEYS) || unitTitle,
        elements: itemsList(lesson?.elements),
        competencies: itemsList(lesson?.competencies),
        hours: text(lesson?.hours || unit?.hours || ''),
        week: text(lesson?.week || unit?.week || ''),
      }));
      return { ...unit, title: unitTitle, domain, lessons };
    });
    return { ...progression, domain: rootDomain, units };
  }

  // بنية عامة: مجال تعلمي ← وحدات ← دروس/مواضيع بعناصر ومدة، كما في
  // التدرجات السنوية الوزارية، مع قبول غياب أي حقل (تحليل قديم أو جزئي).
  // وحدات/دروس بلا مجال بعد التطبيع والتوريث، لتنبيه المراجعة قبل الاعتماد.
  function missingDomainUnits(rawProgression) {
    const progression = normalizeProgression(rawProgression);
    return (Array.isArray(progression?.units) ? progression.units : [])
      .map((unit, unitIndex) => ({ unitIndex, title: text(unit?.title), domain: text(unit?.domain), lessons: Array.isArray(unit?.lessons) ? unit.lessons.length : 0 }))
      .filter((unit) => !unit.domain);
  }

  function flattenProgression(rawProgression) {
    const progression = normalizeProgression(rawProgression);
    const flat = [];
    const units = Array.isArray(progression?.units) ? progression.units : [];
    units.forEach((unit, unitIndex) => {
      const domain = text(unit?.domain);
      const unitTitle = text(unit?.title);
      const lessons = Array.isArray(unit?.lessons) && unit.lessons.length
        ? unit.lessons
        : [{ title: unitTitle, elements: unit?.elements || [], competencies: unit?.competencies || [], hours: unit?.hours || '' }];
      lessons.forEach((lesson, lessonIndex) => {
        const topic = text(lesson?.title) || unitTitle;
        if (!topic && !unitTitle) return;
        flat.push({
          key: `${progression?.id ?? ''}:${unitIndex}:${lessonIndex}`,
          progressionId: progression?.id ?? null,
          unitIndex, lessonIndex,
          domain: text(lesson?.domain || domain),
          // وحدة الدرس الصريحة أولى من عنوان الوحدة الأم، فلا تتكرر قيمة
          // الموضوع في خانة الوحدة إن كانت الوحدة الحقيقية مذكورة.
          unit: text(lesson?.unit) || unitTitle,
          topic,
          elements: itemsList(lesson?.elements).length ? itemsList(lesson?.elements) : itemsList(lesson?.competencies),
          hours: text(lesson?.hours || unit?.hours || ''),
          week: text(lesson?.week || unit?.week || ''),
        });
      });
    });
    return flat;
  }

  // تطبيع للمطابقة فقط: إزالة أداة التعريف وكلمات نوع الحصة التي يكتبها
  // الأستاذ في عنوان الدرس المسجل (تطبيقي/تمارين/تطبيقات حول...) حتى
  // تُربط الدروس القديمة بمواضع التدرج رغم اختلاف الصياغة.
  function matchNormalize(value) {
    return normalize(value)
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .split(' ')
      .map((word) => (word.length > 3 && word.startsWith('ال') ? word.slice(2) : word))
      .filter((word) => !['تطبيقي', 'نظري', 'تمارين', 'تطبيقات', 'حول', 'درس', 'حصه'].includes(word))
      .join(' ').trim();
  }
  function textMatchScore(a, b) {
    const x = matchNormalize(a), y = matchNormalize(b);
    if (!x || !y) return 0;
    if (x === y) return 100;
    const [short, long] = x.length <= y.length ? [x, y] : [y, x];
    if (short.length >= 5 && long.includes(short)) return 70;
    return 0;
  }

  // درجة مطابقة درس مسجل بموضع في التدرج؛ صفر يعني لا مطابقة.
  function lessonItemMatchScore(lesson, item) {
    if (!lesson || !item) return 0;
    if (lesson.progressionId != null && String(lesson.progressionId) === String(item.progressionId)
      && Number(lesson.progressionUnitIndex) === item.unitIndex
      && Number(lesson.progressionLessonIndex) === item.lessonIndex) return 1000;
    let score = textMatchScore(lesson.topic, item.topic);
    // عنوان الدرس القديم قد يكون اسم الوحدة نفسها
    if (!score) score = Math.min(60, textMatchScore(lesson.topic, item.unit));
    if (!score) return 0;
    // خانة الوحدة في الدروس القديمة قد تحمل الوحدة أو المجال
    const unitScore = Math.max(
      textMatchScore(lesson.unit, item.unit),
      textMatchScore(lesson.unit, item.domain),
      textMatchScore(lesson.domain, item.domain),
    );
    if (unitScore) score += 20;
    else if (text(lesson.unit) && text(item.unit)) score -= 10;
    // عناصر مشتركة تقوّي المطابقة عند تشابه العناوين
    const itemElements = new Set((item.elements || []).map(matchNormalize).filter(Boolean));
    let shared = 0;
    for (const element of itemsList(lesson.items)) {
      const normalized = matchNormalize(element);
      if (normalized && [...itemElements].some((e) => e === normalized || (normalized.length >= 5 && e.includes(normalized)) || (e.length >= 5 && normalized.includes(e)))) shared += 1;
    }
    score += Math.min(30, shared * 10);
    return score;
  }

  function lessonMatchesItem(lesson, item) {
    return lessonItemMatchScore(lesson, item) >= 60;
  }

  // أفضل موضع مطابق لدرس مسجل؛ التعادل في القمة مطابقة غامضة لا تُحتسب.
  function bestMatchIndex(lesson, flat) {
    let best = -1, bestScore = 0, secondScore = 0;
    (flat || []).forEach((item, index) => {
      const score = lessonItemMatchScore(lesson, item);
      if (score > bestScore) { secondScore = bestScore; bestScore = score; best = index; }
      else if (score > secondScore) secondScore = score;
    });
    return bestScore >= 60 && bestScore > secondScore ? best : -1;
  }

  function sortLessons(items) {
    const timeOrder = (value) => {
      const match = String(value || '').match(/(?:[01]?\d|2[0-3]):[0-5]\d/);
      return match ? match[0].padStart(5, '0') : '99:99';
    };
    return [...(items || [])].sort((a, b) =>
      String(a?.dateISO || '9999-12-31').localeCompare(String(b?.dateISO || '9999-12-31'))
      || timeOrder(a?.timeSlot).localeCompare(timeOrder(b?.timeSlot))
      || Number(a?.id || 0) - Number(b?.id || 0));
  }

  // موضع قسم في تدرج: آخر درس مسجل، والدرس التالي المقترح.
  // الإنجاز الجزئي يُبقي الدرس نفسه مقترحًا؛ الكلي يتقدم لما بعده.
  function groupProgress(progression, lessons, groupId, subjectFilter) {
    const flat = flattenProgression(progression);
    // تقدم قسم في مادة واحدة: سجلات المادة المطلوبة وحدها، والقديم
    // بلا وسم للمادة الافتراضية (subjectFilter.defaultKey).
    const mine = sortLessons((lessons || []).filter((l) => String(l.groupId) === String(groupId) && !isHolidayType(l)
      && (!subjectFilter?.subjectKey || (l.subjectKey || subjectFilter.defaultKey || '') === subjectFilter.subjectKey)));
    const lastRecorded = mine.length ? mine[mine.length - 1] : null;
    let position = -1; // آخر موضع منجز كليًا
    let partialIndex = -1;
    for (const lesson of mine) {
      const index = bestMatchIndex(lesson, flat);
      if (index < 0) continue;
      if (lesson.completionStatus === 'partial') { if (index > position) partialIndex = index; }
      else { if (index > position) position = index; if (partialIndex <= position) partialIndex = -1; }
    }
    const nextIndex = partialIndex >= 0 ? partialIndex : position + 1;
    const next = nextIndex < flat.length ? flat[nextIndex] : null;
    return {
      total: flat.length,
      doneCount: Math.max(0, position + 1),
      position,
      partial: partialIndex >= 0,
      nextIndex: next ? nextIndex : -1,
      next,
      lastRecorded,
      percent: flat.length ? Math.round(((position + 1) / flat.length) * 100) : 0,
      finished: flat.length > 0 && !next,
    };
  }

  const DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function nextSlotForGroup(timetable, groupId, from = new Date()) {
    const slots = (timetable || []).filter((s) => String(s.groupId) === String(groupId) && DAY_KEYS.includes(s.day) && /^\d{1,2}:\d{2}$/.test(String(s.start || '')));
    let best = null;
    for (const slot of slots) {
      for (let add = 0; add < 8; add += 1) {
        const date = new Date(from.getFullYear(), from.getMonth(), from.getDate() + add);
        if (DAY_KEYS[date.getDay()] !== slot.day) continue;
        const [h, m] = String(slot.start).split(':').map(Number);
        const at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), h, m);
        if (at < from) continue;
        if (!best || at < best.at) best = { slot, at };
        break;
      }
    }
    if (!best) return null;
    const pad = (n) => String(n).padStart(2, '0');
    const end = /^\d{1,2}:\d{2}$/.test(String(best.slot.end || ''))
      ? String(best.slot.end).padStart(5, '0')
      : `${pad((best.at.getHours() + 1) % 24)}:${pad(best.at.getMinutes())}`;
    return {
      dateISO: `${best.at.getFullYear()}-${pad(best.at.getMonth() + 1)}-${pad(best.at.getDate())}`,
      timeSlot: `${String(best.slot.start).padStart(5, '0')} - ${end}`,
    };
  }

  // نسخة درس مسجل لقسم آخر: القسم والتاريخ والتوقيت من جدول القسم الثاني،
  // وبقية المحتوى كما هو قابلًا للتعديل قبل الحفظ.
  function copyLessonDraft(lesson, groupId, timetable, from = new Date()) {
    const slot = nextSlotForGroup(timetable, groupId, from);
    return {
      id: null,
      groupId: Number(groupId),
      dateISO: slot?.dateISO || lesson?.dateISO || '',
      timeSlot: slot?.timeSlot || lesson?.timeSlot || '',
      domain: text(lesson?.domain),
      unit: text(lesson?.unit),
      topic: text(lesson?.topic),
      items: itemsList(lesson?.items).join('\n'),
      sessionType: sessionTypeOf(lesson),
      holiday: isHolidayType(lesson),
      notes: text(lesson?.notes),
      completionStatus: lesson?.completionStatus === 'partial' ? 'partial' : 'full',
      progressionId: lesson?.progressionId ?? null,
      progressionUnitIndex: lesson?.progressionUnitIndex ?? null,
      progressionLessonIndex: lesson?.progressionLessonIndex ?? null,
      lessonPlanId: null,
      lessonPlanTitle: '',
      // النسخ لقسم آخر يحفظ مادة الدرس الأصلي كما هي (الجولة د).
      subjectKey: text(lesson?.subjectKey),
      subjectName: text(lesson?.subjectName || lesson?.subject),
      copiedFromLessonId: lesson?.id ?? null,
    };
  }

  // سجلات مادة واحدة؛ القديم بلا وسم للمادة الافتراضية.
  function lessonsForSubject(lessons, subjectKey, defaultKey) {
    if (!subjectKey) return [...(lessons || [])];
    return (lessons || []).filter((l) => (l?.subjectKey || defaultKey || '') === subjectKey);
  }

  // تسميات التدرج: الابتدائي والمتوسط ميادين/مقاطع، والثانوي
  // مجالات/وحدات؛ البنية واحدة (ميدان←مقطع←درس) والاستخراج
  // يقبل الأسماء كلها أصلًا في DOMAIN_KEYS/UNIT_KEYS.
  function progressionLabels(stage) {
    return stage === 'primary' || stage === 'middle'
      ? { domain: 'الميدان', unit: 'المقطع التعلمي' }
      : { domain: 'المجال', unit: 'الوحدة' };
  }

  function dailyRows(lessons, groups) {
    const nameOf = (id) => text((groups || []).find((g) => String(g.id) === String(id))?.name);
    return sortLessons(lessons).map((lesson) => ({
      id: lesson.id,
      dateISO: lesson.dateISO || '',
      timeSlot: lesson.timeSlot || '',
      level: nameOf(lesson.groupId),
      domain: text(lesson.domain),
      unit: text(lesson.unit),
      flow: isHolidayType(lesson)
        ? sessionTypeLabel(lesson)
        : [text(lesson.topic), ...itemsList(lesson.items)].filter(Boolean).join('\n'),
      topic: text(lesson.topic),
      items: itemsList(lesson.items),
      sessionType: sessionTypeOf(lesson),
      subjectKey: text(lesson.subjectKey),
      subjectName: text(lesson.subjectName || lesson.subject),
      notes: text(lesson.notes),
    }));
  }

  function itemsHtml(items) {
    const list = itemsList(items);
    return list.length ? `<ul class="lr-items">${list.map((item) => `<li><span data-i18n-ignore>${escapeHtml(item)}</span></li>`).join('')}</ul>` : '';
  }

  function textbookRowHtml(lesson, formatDate, meta) {
    const date = typeof formatDate === 'function' ? formatDate(lesson.dateISO) : (lesson.dateISO || '');
    const type = sessionTypeLabel(lesson);
    const primary = meta?.stage === 'primary';
    const labels = progressionLabels(meta?.stage);
    const body = isHolidayType(lesson)
      ? `<span class="lr-type">${escapeHtml(type)}</span>`
      : (primary ? `<p class="lr-unit"><span class="lr-unit-mark">المادة: <span data-i18n-ignore>${escapeHtml(lesson.subjectName || lesson.subject || meta?.subject || '—')}</span> · ${labels.domain}: <span data-i18n-ignore>${escapeHtml(lesson.domain || '—')}</span> · ${labels.unit}: <span data-i18n-ignore>${escapeHtml(lesson.unit || '—')}</span></span></p>`
        : `<p class="lr-unit"><span class="lr-unit-mark">الوحدة: <span data-i18n-ignore>${escapeHtml(lesson.unit || '—')}</span></span></p>`)
        + `<p class="lr-topic"><span class="lr-topic-mark">الموضوع: <span data-i18n-ignore>${escapeHtml(lesson.topic || '—')}</span></span>`
        + (sessionTypeOf(lesson) !== 'theory' ? ` <span class="lr-type">/ ${escapeHtml(type)}</span>` : '')
        + (lesson.completionStatus === 'partial' ? ' <span class="lr-type">(منجز جزئيًا)</span>' : '')
        + `</p>${itemsHtml(lesson.items)}`;
    return `<tr class="lesson-print-row"><td class="lesson-print-date"><span dir="rtl">${escapeHtml(date)}</span></td>`
      + `<td class="lesson-print-time"><span dir="ltr">${escapeHtml(lesson.timeSlot || '—')}</span></td>`
      + `<td class="lesson-print-topic">${body}</td><td class="lesson-print-signature"></td></tr>`;
  }

  const TEXTBOOK_CSS = '.lr-unit{margin:0 0 3px}.lr-unit-mark{font-weight:800}'
    + '.lr-topic{margin:2px 0 3px;font-size:15px;line-height:1.45}.lr-topic-mark{font-weight:800}'
    + '.lr-type{font-weight:800}.lr-items{margin:4px 0 0;padding:0 17px 0 0}.lr-items li{margin:1px 0}';

  function dailyRowHtml(row, formatDate, meta) {
    const date = typeof formatDate === 'function' ? formatDate(row.dateISO) : (row.dateISO || '');
    const flow = row.sessionType === 'holiday' || row.sessionType === 'absence'
      ? `<span class="lr-type">${escapeHtml(row.flow)}</span>`
      : `<p class="lr-topic"><span class="lr-topic-mark"><span data-i18n-ignore>${escapeHtml(row.topic || '—')}</span></span>`
        + (row.sessionType !== 'theory' ? ` <span class="lr-type">/ ${escapeHtml(sessionTypeLabel(row))}</span>` : '')
        + `</p>${itemsHtml(row.items)}`;
    if (meta?.stage === 'primary') {
      // كراس التحضير اليومي الابتدائي من التسجيل نفسه: المادة
      // والميدان/المقطع صريحان لأن أستاذ القسم الواحد يبدّل
      // المادة كل 45 دقيقة، وأستاذ اللغات يبدّل القسم.
      return `<tr class="daily-print-row"><td class="daily-print-date"><span dir="rtl">${escapeHtml(date)}</span></td>`
        + `<td class="daily-print-time" dir="ltr">${escapeHtml(row.timeSlot || '—')}</td>`
        + `<td class="daily-print-level"><span data-i18n-ignore>${escapeHtml(row.level || '—')}</span></td>`
        + `<td class="daily-print-subject"><span data-i18n-ignore>${escapeHtml(row.subjectName || meta?.subject || '—')}</span></td>`
        + `<td class="daily-print-domain"><span data-i18n-ignore>${escapeHtml([row.domain, row.unit].filter(Boolean).join(' / ') || '—')}</span></td>`
        + `<td class="daily-print-flow">${flow}</td>`
        + `<td class="daily-print-notes"><span data-i18n-ignore>${escapeHtml(row.notes || '')}</span></td></tr>`;
    }
    return `<tr class="daily-print-row"><td class="daily-print-date"><span dir="rtl">${escapeHtml(date)}</span></td>`
      + `<td class="daily-print-time" dir="ltr">${escapeHtml(row.timeSlot || '—')}</td>`
      + `<td class="daily-print-level"><span data-i18n-ignore>${escapeHtml(row.level || '—')}</span></td>`
      + `<td class="daily-print-domain"><span data-i18n-ignore>${escapeHtml(row.domain || '—')}</span></td>`
      + `<td class="daily-print-unit"><span data-i18n-ignore>${escapeHtml(row.unit || '—')}</span></td>`
      + `<td class="daily-print-flow">${flow}</td>`
      + `<td class="daily-print-notes"><span data-i18n-ignore>${escapeHtml(row.notes || '')}</span></td></tr>`;
  }

  function dailyPageHtml(rows, meta, formatDate) {
    const branding = meta?.brandingHtml || '';
    return `<section class="daily-print-page"><style>`
      + '.daily-print-page{box-sizing:border-box;width:1123px;height:794px;padding:18px 20px 15px;border:1.5px solid #505050;background:#fff;color:#202020;direction:rtl;font-family:\'Tajawal\',Arial,sans-serif}'
      + '.daily-print-header{border-bottom:2px solid #373737;padding:0 2px 9px}.daily-print-title{font-size:21px;line-height:1.28;text-align:center;font-weight:900;margin:0}'
      + '.daily-print-meta{display:flex;justify-content:center;gap:4px 14px;flex-wrap:wrap;margin-top:6px;font-size:12px}'
      + '.daily-print-table{width:100%;table-layout:fixed;border-collapse:collapse;margin-top:10px;border:1.5px solid #343434}'
      + '.daily-print-table th{background:#f1f1f1;border:1px solid #444;padding:7px 4px;font-size:13.5px;font-weight:900;text-align:center}'
      + '.daily-print-table td{border:1px solid #555;padding:7px 8px;font-size:12.5px;line-height:1.55;vertical-align:top;word-break:break-word}'
      + '.daily-print-table th:nth-child(1),.daily-print-table td:nth-child(1){width:9%;text-align:center}'
      + '.daily-print-table th:nth-child(2),.daily-print-table td:nth-child(2){width:9%;text-align:center}'
      + '.daily-print-table th:nth-child(3),.daily-print-table td:nth-child(3){width:12%;text-align:center}'
      + '.daily-print-table th:nth-child(4),.daily-print-table td:nth-child(4){width:13%}'
      + '.daily-print-table th:nth-child(5),.daily-print-table td:nth-child(5){width:13%}'
      + '.daily-print-table th:nth-child(6),.daily-print-table td:nth-child(6){width:32%}'
      + '.daily-print-table th:nth-child(7),.daily-print-table td:nth-child(7){width:12%}'
      + (meta?.stage === 'primary' ? '.daily-print-table th:nth-child(1),.daily-print-table td:nth-child(1){width:9%}.daily-print-table th:nth-child(2),.daily-print-table td:nth-child(2){width:10%}.daily-print-table th:nth-child(3),.daily-print-table td:nth-child(3){width:11%;text-align:center}.daily-print-table th:nth-child(4),.daily-print-table td:nth-child(4){width:13%;text-align:center}.daily-print-table th:nth-child(5),.daily-print-table td:nth-child(5){width:15%}.daily-print-table th:nth-child(6),.daily-print-table td:nth-child(6){width:30%}.daily-print-table th:nth-child(7),.daily-print-table td:nth-child(7){width:12%}' : '')
      + '.daily-print-date,.daily-print-time{font-weight:800;white-space:pre-line}'
      + TEXTBOOK_CSS
      + `</style><header class="daily-print-header">${branding}`
      + `<h1 class="daily-print-title">${meta?.stage === 'primary' ? 'كراس التحضير اليومي — التعليم الابتدائي' : 'الكراس اليومي'}${meta?.subject ? ` — مادة <span data-i18n-ignore>${escapeHtml(meta.subject)}</span>` : ''}</h1>`
      + `<div class="daily-print-meta"><span><b>الأستاذ:</b> <span data-i18n-ignore>${escapeHtml(meta?.teacherName || '-')}</span></span>`
      + `<span><b>المادة:</b> <span data-i18n-ignore>${escapeHtml(meta?.subject || 'المادة')}</span></span>`
      + `<span><b>السنة الدراسية:</b> ${escapeHtml(meta?.schoolYear || '')}</span>`
      + (meta?.pageLabel ? `<span>${escapeHtml(meta.pageLabel)}</span>` : '')
      + `</div></header><table class="daily-print-table"><thead><tr>`
      + (meta?.stage === 'primary'
        ? '<th>التاريخ</th><th>التوقيت</th><th>القسم</th><th>المادة</th><th>الميدان / المقطع</th><th>سير الحصة / النشاط</th><th>الملاحظات</th>'
        : '<th>التاريخ</th><th>التوقيت</th><th>المستوى</th><th>المجال</th><th>الوحدة</th><th>سير الحصة</th><th>الملاحظات</th>')
      + `</tr></thead><tbody>${rows.map((row) => dailyRowHtml(row, formatDate, meta)).join('')}</tbody></table></section>`;
  }

  function rowHeightEstimate(lesson) {
    const lines = [`${lesson?.unit || ''} ${lesson?.topic || ''}`, ...itemsList(lesson?.items), ...(text(lesson?.notes) ? [text(lesson?.notes)] : [])]
      .reduce((total, line) => total + Math.max(1, Math.ceil(String(line).length / 52)), 0);
    return Math.max(76, Math.min(320, 40 + lines * 20));
  }
  function paginate(items, maxHeight) {
    const pages = [];
    let current = [], height = 0;
    for (const item of items || []) {
      const h = rowHeightEstimate(item);
      if (current.length && height + h > maxHeight) { pages.push(current); current = []; height = 0; }
      current.push(item); height += h;
    }
    if (current.length) pages.push(current);
    return pages;
  }

  return {
    SESSION_TYPES, text, escapeHtml, normalize, itemsList,
    sessionTypeOf, sessionTypeLabel, isHolidayType,
    flattenProgression, normalizeProgression, missingDomainUnits, domainFromHeading, lessonMatchesItem, lessonItemMatchScore, bestMatchIndex, sortLessons, groupProgress,
    nextSlotForGroup, copyLessonDraft, lessonsForSubject, dailyRows,
    textbookRowHtml, TEXTBOOK_CSS, dailyRowHtml, dailyPageHtml, progressionLabels,
    rowHeightEstimate, paginate,
  };
});
