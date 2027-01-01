/* رفيق الأستاذ — فترات إيقاف الإشعارات (عطل واختبارات ونهاية أسبوع).
   دوال نقية قابلة للاختبار: تطبيع الفترات، فحص الإيقاف في لحظة
   معينة، ودمج فترات مستخرجة من صورة دون تكرار. */
(function (global) {
  'use strict';

  var TYPES = ['holiday', 'exams'];

  function cleanText(value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  }

  /* تاريخ ISO محلي YYYY-MM-DD صالح فعليًا (لا 2026-02-31). */
  function normalizeDate(value) {
    var text = cleanText(value)
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[/.]/g, '-');
    var match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (!match) {
      var alt = text.match(/^(\d{1,2})-(\d{1,2})-(\d{4})$/);
      if (!alt) return '';
      match = [alt[0], alt[3], alt[2], alt[1]];
    }
    var year = Number(match[1]), month = Number(match[2]), day = Number(match[3]);
    var date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
    return year + '-' + String(month).padStart(2, '0') + '-' + String(day).padStart(2, '0');
  }

  function normalizePeriod(value, fallbackId) {
    if (!value || typeof value !== 'object') return null;
    var start = normalizeDate(value.start);
    var end = normalizeDate(value.end) || start;
    if (!start) return null;
    if (end < start) { var tmp = start; start = end; end = tmp; }
    return {
      id: value.id || fallbackId || ('pause-' + start + '-' + end),
      name: cleanText(value.name) || (value.type === 'exams' ? 'فترة اختبارات' : 'عطلة'),
      type: TYPES.indexOf(value.type) >= 0 ? value.type : 'holiday',
      start: start,
      end: end
    };
  }

  function normalizePeriods(periods) {
    var seen = {};
    return (periods || [])
      .map(function (period, index) { return normalizePeriod(period, 'pause-' + index); })
      .filter(Boolean)
      .filter(function (period) {
        var key = period.type + '|' + period.start + '|' + period.end + '|' + period.name;
        if (seen[key]) return false;
        seen[key] = true;
        return true;
      })
      .sort(function (a, b) { return a.start.localeCompare(b.start) || a.end.localeCompare(b.end); });
  }

  function localISODate(date) {
    var d = date instanceof Date ? date : new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  /* هل الإشعارات متوقفة في هذه اللحظة؟ الفترة تشمل يومي البداية
     والنهاية كاملين. نهاية الأسبوع في الجزائر: الجمعة والسبت. */
  function pauseStatusAt(periods, weekendPause, when) {
    var date = when instanceof Date ? when : new Date(when === undefined ? Date.now() : when);
    var iso = localISODate(date);
    if (!iso) return { paused: false, period: null, weekend: false, until: '' };
    var period = normalizePeriods(periods).filter(function (item) {
      return iso >= item.start && iso <= item.end;
    })[0] || null;
    if (period) return { paused: true, period: period, weekend: false, until: period.end };
    var day = date.getDay();
    if (weekendPause && (day === 5 || day === 6)) {
      var until = new Date(date);
      until.setDate(until.getDate() + (day === 5 ? 1 : 0));
      return { paused: true, period: null, weekend: true, until: localISODate(until) };
    }
    return { paused: false, period: null, weekend: false, until: '' };
  }

  function isPausedAt(periods, weekendPause, when) {
    return pauseStatusAt(periods, weekendPause, when).paused;
  }

  /* دمج فترات مؤكدة من المستخدم (يدوية أو مستخرجة) مع الموجودة. */
  function mergePeriods(existing, incoming) {
    return normalizePeriods([].concat(existing || [], incoming || []));
  }


  /* --- استخراج فترات العطل والاختبارات من نتيجة تحليل صورة ---
     الخادم المستضاف لا يعرف إجراء calendar.analyze، لكن إجراء
     progression.analyze الموجود أصلًا يحلل الوثائق التربوية ويرجع
     وحدات ودروسًا بعناوين وعناصر نصية فيها التواريخ بالعربية.
     هنا نحوّل تلك النتيجة محليًا إلى فترات إيقاف. */

  var MONTHS = {
    'جانفي': 1, 'يناير': 1, 'janvier': 1, 'january': 1,
    'فيفري': 2, 'فبراير': 2, 'février': 2, 'fevrier': 2, 'february': 2,
    'مارس': 3, 'mars': 3, 'march': 3,
    'أفريل': 4, 'افريل': 4, 'أبريل': 4, 'ابريل': 4, 'avril': 4, 'april': 4,
    'ماي': 5, 'مايو': 5, 'mai': 5, 'may': 5,
    'جوان': 6, 'يونيو': 6, 'juin': 6, 'june': 6,
    'جويلية': 7, 'يوليو': 7, 'juillet': 7, 'july': 7,
    'أوت': 8, 'اوت': 8, 'أغسطس': 8, 'اغسطس': 8, 'août': 8, 'aout': 8, 'august': 8,
    'سبتمبر': 9, 'septembre': 9, 'september': 9,
    'أكتوبر': 10, 'اكتوبر': 10, 'octobre': 10, 'october': 10,
    'نوفمبر': 11, 'novembre': 11, 'november': 11,
    'ديسمبر': 12, 'décembre': 12, 'decembre': 12, 'december': 12
  };
  var MONTH_PATTERN = Object.keys(MONTHS).sort(function (a, b) { return b.length - a.length; }).join('|');

  function shiftISODate(iso, days) {
    var parts = iso.split('-').map(Number);
    var date = new Date(parts[0], parts[1] - 1, parts[2] + days);
    return localISODate(date);
  }

  function makeISODate(year, month, day) {
    var date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
    return localISODate(date);
  }

  /* يحلل نص فترة مثل:
     «من 06 إلى 10 ديسمبر 2026»، «أيام: 2، 3، 4، 7، 8 مارس 2027»،
     «من مساء الثلاثاء 27 أكتوبر 2026 إلى صباح الاثنين 02 نوفمبر 2026»
     (المساء يعني أن آخر يوم دراسة هو ذلك اليوم، والصباح يعني أن
     الدراسة تستأنف ذلك اليوم، فتُضبط الحدود على أيام العطلة فعلًا)،
     و«du 6 au 10 décembre 2026». يرجع {start,end} أو null. */
  function parseCalendarDateRange(value, fallbackYears) {
    var text = cleanText(value)
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .toLowerCase();
    if (!text) return null;

    var isoDates = text.match(/\d{4}-\d{1,2}-\d{1,2}/g);
    if (isoDates && isoDates.length) {
      var iso = isoDates.map(normalizeDate).filter(Boolean).sort();
      if (iso.length) return { start: iso[0], end: iso[iso.length - 1] };
    }

    var mentions = [];
    var mentionRe = new RegExp('(\\d{1,2})\\s+(' + MONTH_PATTERN + ')(?:\\s+(\\d{4}))?', 'g');
    var match;
    while ((match = mentionRe.exec(text)) !== null) {
      mentions.push({
        day: Number(match[1]),
        month: MONTHS[match[2]],
        year: match[3] ? Number(match[3]) : null,
        index: match.index
      });
    }
    /* تواريخ رقمية مثل 27/10/2026 أو 27-10-2026 أو 27/10. */
    var numericRe = /(^|[^\d])(\d{1,2})[\/-](\d{1,2})(?:[\/-](\d{4}))?(?![\d])/g;
    while ((match = numericRe.exec(text)) !== null) {
      var numericDay = Number(match[2]), numericMonth = Number(match[3]);
      if (numericDay < 1 || numericDay > 31 || numericMonth < 1 || numericMonth > 12) continue;
      mentions.push({
        day: numericDay,
        month: numericMonth,
        year: match[4] ? Number(match[4]) : null,
        index: match.index + match[1].length,
        numeric: true
      });
    }
    mentions.sort(function (a, b) { return a.index - b.index; });
    if (!mentions.length) return null;

    /* «من 06 إلى 10 ديسمبر 2026» و«أيام: 2، 3، 4 مارس 2027»:
       أيام بلا شهر قبل الذكر الكامل تتبع شهره وسنته. */
    var head = text.slice(0, mentions[0].index);
    var bareDays = mentions[0].numeric ? [] : (head.match(/\d{1,2}/g) || []).map(Number)
      .filter(function (day) { return day >= 1 && day <= 31; });
    var dates = bareDays.map(function (day) {
      return { day: day, month: mentions[0].month, year: mentions[0].year, index: 0 };
    }).concat(mentions);

    /* إكمال السنة الناقصة من أقرب ذكر لاحق/سابق مع مراعاة عبور السنة. */
    for (var i = 0; i < dates.length; i++) {
      if (dates[i].year) continue;
      var ref = null;
      for (var j = i + 1; j < dates.length; j++) if (dates[j].year) { ref = dates[j]; break; }
      if (!ref) for (var k = i - 1; k >= 0; k--) if (dates[k].year) { ref = dates[k]; break; }
      if (!ref) {
        var years = (fallbackYears || []).filter(Boolean);
        if (!years.length) return null;
        dates[i].year = years.length > 1
          ? (dates[i].month >= 9 ? years[0] : years[years.length - 1])
          : years[0];
        continue;
      }
      dates[i].year = ref.year + (dates[i].month > ref.month && i < dates.indexOf(ref) ? -1
        : dates[i].month < ref.month && i > dates.indexOf(ref) ? 1 : 0);
    }

    var isos = dates.map(function (d) { return makeISODate(d.year, d.month, d.day); }).filter(Boolean).sort();
    if (!isos.length) return null;
    var start = isos[0];
    var end = isos[isos.length - 1];

    /* حدود المساء/الصباح في صياغة العطل الرسمية، قبل التاريخ أو بعده:
       «من مساء الثلاثاء 27 أكتوبر» و«27 أكتوبر 2026 مساءً». */
    var secondIndex = mentions.length > 1 ? mentions[1].index : text.length;
    if (/مساء|soir|soiree|soirée/.test(text.slice(0, secondIndex))) start = shiftISODate(start, 1);
    var lastMention = mentions[mentions.length - 1];
    var aroundLast = text.slice(Math.max(0, lastMention.index - 35), lastMention.index + 35);
    if (/صباح|matin/.test(aroundLast)) end = shiftISODate(end, -1);
    if (end < start) return null;
    return { start: start, end: end };
  }

  function periodTypeFromText(text) {
    if (/عطل|vacances|holiday/.test(text)) return 'holiday';
    if (/اختبار|امتحان|examens|exams/.test(text)) return 'exams';
    return '';
  }

  /* تطبيع الطور: القيم الداخلية primary/middle/high، مع قبول
     الصياغات العربية والفرنسية والإنجليزية الواردة من الإعدادات
     القديمة أو من تحليل الوثائق، حتى لا يسقط الثانوي في المتوسط. */
  function normalizeStage(value) {
    var text = cleanText(value).toLowerCase()
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
    if (!text) return '';
    if (text === 'primary' || /ابتدايي|ابتدائي|primaire|primary/.test(text)) return 'primary';
    if (text === 'middle' || /متوسط|moyen|middle/.test(text)) return 'middle';
    if (text === 'high' || /ثانوي|secondaire|secondary|high/.test(text)) return 'high';
    return '';
  }

  function stageFromText(value) {
    var text = cleanText(value);
    if (/الثالثة\s*ثانوي|3\s*ثانوي|terminale/.test(text)) return 'high';
    if (/الرابعة\s*متوسط|4\s*متوسط/.test(text)) return 'middle';
    return normalizeStage(text);
  }

  /* يفكّ نصًا واحدًا جمع عدة فترات (كما ترجع نتيجة تحليل الوثائق
     أحيانًا: العطل الثلاث في عنصر واحد) إلى مقاطع لكل فترة. */
  function segmentCalendarText(value) {
    var text = String(value || '')
      .replace(/\r/g, '\n')
      .replace(/[•·;؛]/g, '\n')
      .replace(/(عطلة\s+(?:الخريف|الشتاء|الربيع|الصيف))/g, '\n$1')
      .replace(/(^|[\n؛;])\s*((?:الخريف|الشتاء|الربيع)\s*[:：])/g, '$1\n$2')
      .replace(/(اختبارات\s+الفصل)/g, '\n$1')
      .replace(/(السنة\s+(?:الرابعة\s+متوسط|الثالثة\s+ثانوي))/g, '\n$1')
      .replace(/(^|[\n؛;])\s*((?:الفصل\s+(?:الأول|الثاني|الثالث))\s*[:：])/g, '$1\n$2');
    return text.split('\n').map(cleanText).filter(Boolean);
  }

  function periodNameFromText(text, context, type) {
    var joined = cleanText(text + ' ' + context);
    if (type === 'holiday') {
      var season = joined.match(/(الخريف|الشتاء|الربيع|الصيف|خريف|شتاء|ربيع|صيف)/);
      if (season) return 'عطلة ال' + season[1].replace(/^ال/, '');
      return 'عطلة';
    }
    if (/الثالثة\s*ثانوي/.test(joined)) return 'اختبارات الفصل الثالث (السنة الثالثة ثانوي)';
    if (/الرابعة\s*متوسط/.test(joined)) return 'اختبارات الفصل الثالث (السنة الرابعة متوسط)';
    var term = joined.match(/الفصل\s+(الأول|الثاني|الثالث)/);
    if (term) return 'اختبارات الفصل ' + term[1];
    return 'فترة اختبارات';
  }

  function periodKey(period) {
    var name = cleanText(period.name);
    if (period.type === 'holiday') {
      var season = name.match(/(الخريف|الشتاء|الربيع|الصيف)/);
      return 'holiday|' + (season ? season[1] : name);
    }
    if (/الثالثة\s*ثانوي/.test(name)) return 'exams|high-final';
    if (/الرابعة\s*متوسط/.test(name)) return 'exams|middle-final';
    var term = name.match(/الفصل\s+(الأول|الثاني|الثالث)/);
    return 'exams|' + (term ? term[1] : name);
  }

  /* يحوّل نتيجة progression.analyze إلى فترات إيقاف. يقرأ كل حقول
     النتيجة (العناصر والكفاءات والأنشطة وملاحظات الدرس والوحدة
     والمنهاج وملخص المصدر)، لا عناصر الدرس فقط، لأن محلل الوثائق
     يضع العطل أحيانًا في حقل آخر فتسقط. اختبارات طور آخر صريح
     تُستبعد، والعطل المشتركة تُؤخذ مع إزالة التكرار. */
  function periodsFromProgressionAnalysis(analysis, stage) {
    var teacherStage = normalizeStage(stage);
    var allText = '';
    try { allText = JSON.stringify(analysis || {}); } catch (error) { allText = ''; }
    var schoolYears = [];
    var yearMatch = allText.match(/(20\d{2})\s*[-/]\s*(20\d{2})/);
    if (yearMatch) schoolYears = [Number(yearMatch[1]), Number(yearMatch[2])];

    var entries = [];
    function walk(value, context) {
      if (typeof value === 'string') {
        segmentCalendarText(value).forEach(function (segment) {
          entries.push({ text: segment, context: context.titles.join(' '), titles: context.titles.slice(), stage: context.stage });
        });
        return;
      }
      if (Array.isArray(value)) {
        value.forEach(function (item) { walk(item, context); });
        return;
      }
      if (!value || typeof value !== 'object') return;
      var next = {
        stage: normalizeStage(value.stage) || stageFromText(value.level) || context.stage,
        titles: context.titles.slice()
      };
      ['subject', 'title'].forEach(function (key) {
        if (typeof value[key] === 'string' && cleanText(value[key])) next.titles.push(cleanText(value[key]));
      });
      Object.keys(value).forEach(function (key) {
        if (key === 'confidence') return;
        walk(value[key], next);
      });
    }
    walk(analysis, { stage: '', titles: [] });

    var found = [];
    entries.forEach(function (entry) {
      var type = periodTypeFromText(entry.text);
      if (!type) {
        /* أقرب عنوان أولًا: عنوان المنهاج قد يذكر العطل والاختبارات معًا
           فلا يصح أن يحوّل فترة اختبارات إلى عطلة. */
        for (var t = entry.titles.length - 1; t >= 0 && !type; t--) {
          type = periodTypeFromText(entry.titles[t]);
        }
      }
      if (!type) return;
      var range = parseCalendarDateRange(entry.text, schoolYears);
      if (!range) return;
      if (type === 'exams' && teacherStage) {
        var entryStage = stageFromText(entry.text) || entry.stage;
        if (entryStage && entryStage !== teacherStage) return;
      }
      var name = periodNameFromText(entry.text, entry.context, type);
      found.push({
        id: 'pause-' + type + '-' + range.start + '-' + range.end,
        name: name,
        type: type,
        start: range.start,
        end: range.end
      });
    });

    /* إزالة التكرار: الفترة نفسها قد ترد بصياغتين (بحدود مساء/صباح
       مضبوطة أو بلا ضبط) ومن أكثر من طور؛ عند التداخل لنفس الفترة
       نُبقي الأضيق لأنه المضبوط على أيام التوقف فعلًا. */
    function duration(period) {
      return (new Date(period.end) - new Date(period.start)) / 86400000;
    }
    var byDuration = found.slice().sort(function (a, b) {
      return duration(a) - duration(b) || a.start.localeCompare(b.start);
    });
    var kept = [];
    byDuration.forEach(function (period) {
      var duplicate = kept.some(function (item) {
        return item.type === period.type
          && periodKey(item) === periodKey(period)
          && period.start <= item.end && item.start <= period.end;
      });
      if (!duplicate) kept.push(period);
    });
    return normalizePeriods(kept);
  }


  /* اختصارات فترة جاهزة لملخص التتبع (1.6.65):
     الأسبوع من الأحد إلى السبت، الشهر ميلادي كامل، والفصل من
     فترات الاختبارات المحفوظة: ينتهي بنهاية اختباراته ويبدأ بعد
     نهاية اختبارات/عطلة الفصل السابق؛ دون فترات محفوظة تقسيم
     تقريبي موثق: الأول سبتمبر-ديسمبر، الثاني جانفي-مارس،
     الثالث أفريل-جوان. */
  function addDays(iso, days) {
    var parts = iso.split('-').map(Number);
    var date = new Date(parts[0], parts[1] - 1, parts[2] + days);
    return localISODate(date);
  }

  function periodShortcut(kind, periods, when) {
    var date = when instanceof Date ? when : new Date(when === undefined ? Date.now() : when);
    var today = localISODate(date);
    if (!today) return null;
    if (kind === 'week') {
      var start = addDays(today, -date.getDay());
      return { from: start, to: addDays(start, 6) };
    }
    if (kind === 'month') {
      var first = today.slice(0, 8) + '01';
      var next = new Date(date.getFullYear(), date.getMonth() + 1, 1);
      return { from: first, to: addDays(localISODate(next), -1) };
    }
    if (kind === 'term') {
      var exams = normalizePeriods(periods).filter(function (item) { return item.type === 'exams'; });
      var current = exams.filter(function (item) { return today <= item.end; })[0] || exams[exams.length - 1];
      if (current) {
        var before = normalizePeriods(periods).filter(function (item) {
          return item.end < current.start && item !== current;
        });
        var previousEnd = before.length ? before[before.length - 1].end : '';
        var yearStart = (date.getMonth() >= 7 ? date.getFullYear() : date.getFullYear() - 1) + '-09-01';
        return { from: previousEnd ? addDays(previousEnd, 1) : yearStart, to: current.end };
      }
      var month = date.getMonth() + 1;
      var year = date.getFullYear();
      if (month >= 9) return { from: year + '-09-01', to: year + '-12-31' };
      if (month <= 3) return { from: year + '-01-01', to: year + '-03-31' };
      return { from: year + '-04-01', to: year + '-06-30' };
    }
    return null;
  }

  var api = {
    TYPES: TYPES,
    normalizeDate: normalizeDate,
    normalizePeriod: normalizePeriod,
    normalizePeriods: normalizePeriods,
    localISODate: localISODate,
    pauseStatusAt: pauseStatusAt,
    isPausedAt: isPausedAt,
    mergePeriods: mergePeriods,
    normalizeStage: normalizeStage,
    parseCalendarDateRange: parseCalendarDateRange,
    periodsFromProgressionAnalysis: periodsFromProgressionAnalysis,
    periodShortcut: periodShortcut
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantNotificationPause = api;
})(typeof window !== 'undefined' ? window : globalThis);
