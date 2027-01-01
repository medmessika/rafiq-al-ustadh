/* رفيق الأستاذ — منطق المذكرات والدروس النقي القابل للاختبار:
   بحث وتصفية، نسخ لسنة جديدة، اختيار حصة الجدول، حالة الإنجاز،
   وبناء صفحات طباعة المذكرة A4 دون قص. لا يغيّر أي بيانات. */
(function (global) {
  'use strict';

  var FIELDS = ['lessonNumber','title','subject','stage','level','track','classLabel','schoolYear','domain','unit','sourceFileName',
    'objectives','competencies','resources','steps','assessment','homework','notes'];
  var DAY_KEYS = ['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];

  function text(value) { return value === null || value === undefined ? '' : String(value); }

  function normalizeSearch(value) {
    return text(value).toLowerCase()
      .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
      .replace(/[إأآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  }

  function stageKey(value) {
    var raw = normalizeSearch(value);
    if (['primary','ابتدائي','الابتدائي','primaire'].indexOf(raw) >= 0) return 'primary';
    if (['middle','متوسط','المتوسط','moyen'].indexOf(raw) >= 0) return 'middle';
    if (['high','secondary','ثانوي','الثانوي','secondaire'].indexOf(raw) >= 0) return 'high';
    return raw;
  }

  function searchableText(item) {
    item = item || {};
    return normalizeSearch(FIELDS.map(function (field) { return item[field]; }).join(' '));
  }

  function filterLessonPlans(items, filters) {
    filters = filters || {};
    var query = normalizeSearch(filters.search);
    var terms = query ? query.split(' ') : [];
    return (items || []).filter(function (item) {
      var haystack = searchableText(item);
      if (terms.some(function (term) { return haystack.indexOf(term) < 0; })) return false;
      if (filters.subject && normalizeSearch(item.subject) !== normalizeSearch(filters.subject)) return false;
      if (filters.level && normalizeSearch(item.level) !== normalizeSearch(filters.level)) return false;
      if (filters.unit && normalizeSearch(item.unit) !== normalizeSearch(filters.unit)) return false;
      if (filters.stage && stageKey(item.stage) !== stageKey(filters.stage)) return false;
      return true;
    }).slice().sort(function (a, b) {
      return text(b.updatedAt || b.createdAt).localeCompare(text(a.updatedAt || a.createdAt));
    });
  }

  function filterOptions(items, field) {
    var seen = {}, values = [];
    (items || []).forEach(function (item) {
      var value = text(item && item[field]).trim();
      var key = field === 'stage' ? stageKey(value) : normalizeSearch(value);
      if (!value || seen[key]) return;
      seen[key] = true; values.push(value);
    });
    return values.sort(function (a, b) { return a.localeCompare(b, 'ar'); });
  }

  function nextSchoolYear(value) {
    var raw = text(value).trim();
    var match = raw.match(/(\d{4})\s*[-/]\s*(\d{4})/);
    if (match) return (Number(match[1]) + 1) + '-' + (Number(match[2]) + 1);
    var single = raw.match(/(\d{4})/);
    if (single) return String(Number(single[1]) + 1) + '-' + String(Number(single[1]) + 2);
    var now = new Date();
    var start = now.getMonth() >= 8 ? now.getFullYear() + 1 : now.getFullYear();
    return start + '-' + (start + 1);
  }

  function copyForNewSchoolYear(item, fallbackYear) {
    var copy = {};
    Object.keys(item || {}).forEach(function (key) { copy[key] = item[key]; });
    delete copy.id; delete copy.createdAt; delete copy.updatedAt;
    delete copy.completionStatus; delete copy.lastUsedAt; delete copy.lastUsedGroupId;
    delete copy.pinned; delete copy.lastOpenedAt; delete copy.archived;
    copy.schoolYear = nextSchoolYear(copy.schoolYear || fallbackYear);
    return copy;
  }

  function clockMinutes(value) {
    var match = text(value).match(/^(\d{1,2}):(\d{2})/);
    return match ? Number(match[1]) * 60 + Number(match[2]) : null;
  }
  function clockLabel(minutes) {
    minutes = ((minutes % 1440) + 1440) % 1440;
    return String(Math.floor(minutes / 60)).padStart(2, '0') + ':' +
      String(minutes % 60).padStart(2, '0');
  }
  function slotEnd(slot) {
    var end = clockMinutes(slot && slot.end);
    if (end !== null) return clockLabel(end);
    var start = clockMinutes(slot && slot.start);
    return start === null ? '' : clockLabel(start + 60);
  }
  function dateISO(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') +
      '-' + String(date.getDate()).padStart(2, '0');
  }

  /* الحصة الجارية أولًا، وإلا أقرب حصة قادمة خلال أسبوع مع تاريخها. */
  function pickTimetableSlot(timetable, now) {
    now = now instanceof Date ? now : new Date(now || Date.now());
    var candidates = [];
    (timetable || []).forEach(function (slot) {
      var dayIndex = DAY_KEYS.indexOf(slot && slot.day);
      var start = clockMinutes(slot && slot.start);
      if (dayIndex < 0 || start === null) return;
      for (var offset = 0; offset <= 7; offset++) {
        var date = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset,
          Math.floor(start / 60), start % 60, 0, 0);
        if (date.getDay() !== dayIndex) continue;
        var endMinutes = clockMinutes(slotEnd(slot));
        var end = new Date(date.getTime() +
          (((endMinutes - start + 1440) % 1440) || 60) * 60000);
        if (end <= now) continue;
        candidates.push({ slot: slot, date: date, end: end,
          current: date <= now && now < end });
        break;
      }
    });
    candidates.sort(function (a, b) { return a.date - b.date; });
    var chosen = candidates[0];
    if (!chosen) return null;
    return {
      groupId: Number(chosen.slot.groupId) || 0,
      dateISO: dateISO(chosen.date),
      timeSlot: clockLabel(clockMinutes(chosen.slot.start)) + ' - ' + slotEnd(chosen.slot),
      room: text(chosen.slot.room), day: chosen.slot.day, current: chosen.current
    };
  }

  var SECTION_LABELS = [
    ['objectives', 'الأهداف التعليمية'], ['competencies', 'الكفاءة المستهدفة'],
    ['resources', 'الوسائل والموارد'], ['steps', 'مراحل سير الدرس'],
    ['assessment', 'التقويم والدعم'], ['homework', 'الواجب المنزلي'],
    ['notes', 'ملاحظات الأستاذ']
  ];

  function lessonItemsText(item) {
    item = item || {};
    return SECTION_LABELS.filter(function (pair) { return text(item[pair[0]]).trim(); })
      .map(function (pair) { return pair[1] + ':\n' + text(item[pair[0]]).trim(); })
      .join('\n');
  }

  function completionStatus(plan, lessons) {
    if (!plan || plan.id === null || plan.id === undefined) return 'planned';
    var linked = (lessons || []).filter(function (lesson) {
      return lesson && String(lesson.lessonPlanId) === String(plan.id) && !lesson.holiday;
    });
    if (linked.some(function (lesson) { return lesson.completionStatus !== 'partial'; })) return 'full';
    if (linked.length) return 'partial';
    return plan.completionStatus === 'full' || plan.completionStatus === 'partial'
      ? plan.completionStatus : 'planned';
  }

  function lastUse(plan, lessons) {
    if (!plan || plan.id === null || plan.id === undefined) return null;
    var linked = (lessons || []).filter(function (lesson) {
      return lesson && String(lesson.lessonPlanId) === String(plan.id) && !lesson.holiday;
    }).sort(function (a, b) {
      return text(b.dateISO).localeCompare(text(a.dateISO));
    });
    return linked[0] || null;
  }

  function escapeHtml(value) {
    return text(value).replace(/&/g, '&amp;').replace(/</g, '&lt;')
      .replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function wrappedLines(value, charsPerLine) {
    var lines = [];
    text(value).split(/\r?\n/).forEach(function (paragraph) {
      var words = paragraph.trim().split(/\s+/).filter(Boolean);
      if (!words.length) { lines.push(''); return; }
      var line = '';
      words.forEach(function (word) {
        while (word.length > charsPerLine) {
          if (line) { lines.push(line); line = ''; }
          lines.push(word.slice(0, charsPerLine)); word = word.slice(charsPerLine);
        }
        if (!line) line = word;
        else if ((line + ' ' + word).length <= charsPerLine) line += ' ' + word;
        else { lines.push(line); line = word; }
      });
      if (line) lines.push(line);
    });
    return lines.length ? lines : [''];
  }

  /* صفحات A4 ثابتة 794×1123 بهوامش داخلية، والمحتوى الطويل
     يُقسَّم على صفحات تتمة بدل قصه. meta يحمل بيانات الرأس. */
  function buildPrintPages(plan, meta) {
    plan = plan || {}; meta = meta || {};
    var dir = meta.dir === 'ltr' ? 'ltr' : 'rtl';
    var align = dir === 'rtl' ? 'right' : 'left';
    var blocks = [];
    SECTION_LABELS.forEach(function (pair) {
      var value = text(plan[pair[0]]).trim();
      if (!value) return;
      var lines = wrappedLines(value, 88);
      var first = true;
      while (lines.length) {
        var chunk = lines.splice(0, 14);
        blocks.push({ label: pair[1] + (first ? '' : ' (تتمة)'),
          lines: chunk, height: 42 + chunk.length * 25 });
        first = false;
      }
    });
    if (!blocks.length) blocks.push({ label: 'محتوى المذكرة', lines: ['—'], height: 67 });

    var pages = [], current = [], used = 0, capacity = 720;
    blocks.forEach(function (block) {
      if (current.length && used + block.height > capacity) {
        pages.push(current); current = []; used = 0; capacity = 880;
      }
      current.push(block); used += block.height;
    });
    if (current.length) pages.push(current);

    var stageLabels = { primary: 'ابتدائي', middle: 'متوسط', high: 'ثانوي' };
    var metaRows = [
      ['المؤسسة', meta.schoolName], ['الأستاذ', meta.teacherName],
      ['المادة', plan.subject || meta.subject], ['القسم / المستوى', meta.groupName || plan.level],
      ['الشعبة / الجذع', plan.track], ['الطور', stageLabels[stageKey(plan.stage)] || plan.stage],
      ['الوحدة / المقطع', plan.unit], ['السنة الدراسية', plan.schoolYear || meta.schoolYear],
      ['الفصل', meta.term], ['التاريخ', meta.dateLabel], ['التوقيت', meta.timeSlot]
    ].filter(function (row) { return text(row[1]).trim(); });

    return pages.map(function (pageBlocks, pageIndex) {
      var header = pageIndex === 0
        ? '<header class="lp-head">' +
          (meta.brandingHtml ? '<div class="lp-brand">' + meta.brandingHtml + '</div>' : '') +
          '<p class="lp-republic">الجمهورية الجزائرية الديمقراطية الشعبية</p>' +
          '<h1 class="lp-title">مذكرة درس: ' + escapeHtml(plan.title || 'دون عنوان') + '</h1>' +
          '<div class="lp-meta">' + metaRows.map(function (row) {
            return '<span><b>' + escapeHtml(row[0]) + ':</b> ' + escapeHtml(row[1]) + '</span>';
          }).join('') + '</div></header>'
        : '<header class="lp-head lp-head-small"><h1 class="lp-title-small">مذكرة درس: ' +
          escapeHtml(plan.title || 'دون عنوان') + ' (تتمة)</h1></header>';
      var body = pageBlocks.map(function (block) {
        return '<section class="lp-section"><h2>' + escapeHtml(block.label) + '</h2>' +
          block.lines.map(function (line) {
            return '<p>' + (line ? escapeHtml(line) : '&nbsp;') + '</p>';
          }).join('') + '</section>';
      }).join('');
      return '<section class="lesson-plan-print-page" dir="' + dir + '"><style>' +
        '.lesson-plan-print-page{box-sizing:border-box;width:794px;height:1123px;min-height:1123px;' +
        'padding:34px 42px 30px;border:1.5px solid #505050;background:#fff;color:#202020;' +
        'direction:' + dir + ';text-align:' + align + ';font-family:Tajawal,Arial,sans-serif;overflow:hidden}' +
        '.lp-head{border-bottom:2.5px solid #0f4c5c;padding-bottom:12px;margin-bottom:14px}' +
        '.lp-brand>div{margin:0 0 6px!important}.lp-republic{text-align:center;font-size:13px;' +
        'font-weight:700;color:#475569;margin:0 0 4px}.lp-title{text-align:center;font-size:25px;' +
        'line-height:1.35;font-weight:900;color:#0f3550;margin:0}.lp-title-small{font-size:18px;' +
        'font-weight:900;color:#0f3550;margin:0}.lp-meta{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px 14px;' +
        'margin-top:10px;font-size:13px;line-height:1.5}.lp-meta span{min-width:0;overflow-wrap:anywhere}.lp-meta b{font-weight:900}' +
        '.lp-section{border:1px solid #cbd5e1;border-radius:10px;padding:10px 14px;margin:0 0 12px;' +
        'background:#fff}.lp-section h2{font-size:16.5px;font-weight:900;color:#0f4c5c;margin:0 0 6px;' +
        'border-bottom:1px solid #e2e8f0;padding-bottom:4px}.lp-section p{font-size:14.5px;' +
        'line-height:1.72;margin:0;white-space:pre-wrap;word-break:break-word}' +
        '.lp-footer{position:absolute;bottom:16px;left:0;right:0;display:flex;' +
        'justify-content:space-between;font-size:10.5px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:6px}' +
        '</style><div style="position:relative;height:100%">' + header + body +
        '<footer class="lp-footer"><span>رفيق الأستاذ — مذكرة درس</span><span>الصفحة ' +
        (pageIndex + 1) + '/' + pages.length + '</span></footer></div></section>';
    });
  }


  /* ---------- مكتبة ملفات المذكرات والدروس ----------
     البطاقة درس واحد، وملفاه مذكرة وأثر كتابي. المنطق هنا نقي:
     استنتاج بيانات الملف، الربط، كشف التكرار، البحث والترتيب والحجم. */
  function latinDigits(value) {
    return text(value).replace(/[٠-٩]/g, function (d) {
      return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d));
    }).replace(/[۰-۹]/g, function (d) {
      return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    });
  }

  function documentKindFromName(value) {
    var name = normalizeSearch(latinDigits(value));
    if (/(^| )(الاثر الكتابي|اثر كتابي|اثر|الدرس الكتابي|محتوي الدرس|وثيقه الدرس|lesson content|student lesson)( |$)/.test(name)) return 'effect';
    if (/(^| )(المذكره|مذكره|البطاقه الفنيه|بطاقه فنيه|تحضير|lesson plan|fiche)( |$)/.test(name)) return 'memo';
    return 'memo';
  }

  function inferLessonNumber(value) {
    var raw = latinDigits(value);
    var match = raw.match(/(?:رقم\s*(?:المذكرة|البطاقة|الدرس)?|المذكرة|البطاقة(?:\s*الفنية)?|الدرس|no\.?|n°|#)\s*[:\-]?\s*0*(\d{1,3})\b/i);
    if (match) return String(Number(match[1]));
    var stem = raw.replace(/\.[^.]+$/, '');
    match = stem.match(/(?:^|[\s_\-])0*(\d{1,3})(?:$|[\s_\-])/);
    if (match && Number(match[1]) > 0) return String(Number(match[1]));
    return '';
  }

  function cleanDocumentTitle(fileName, lessonNumber) {
    var title = latinDigits(fileName).replace(/\.[^.]+$/, '')
      .replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
    title = title
      .replace(/(?:الأثر الكتابي|الاثر الكتابي|أثر كتابي|اثر كتابي|البطاقة الفنية|بطاقة فنية|المذكرة|مذكرة|تحضير الدرس|وثيقة الدرس)/gi, ' ')
      .replace(/(?:رقم|no\.?|n°|#)\s*[:\-]?\s*0*\d{1,3}\b/gi, ' ');
    if (lessonNumber) {
      title = title.replace(new RegExp('(^|[\\s\\-])0*' + lessonNumber + '($|[\\s\\-])', 'g'), ' ');
    }
    title = title.replace(/^[\s\-–—:]+|[\s\-–—:]+$/g, '').replace(/\s+/g, ' ').trim();
    return title;
  }

  function labeledValue(lines, labels) {
    for (var i = 0; i < lines.length; i++) {
      var line = text(lines[i]).trim();
      for (var j = 0; j < labels.length; j++) {
        var label = labels[j];
        if (line === label && lines[i + 1]) return text(lines[i + 1]).trim();
        if (line.indexOf(label + ':') === 0) return line.slice(label.length + 1).trim();
        if (line.indexOf(label + ' :') === 0) return line.slice(label.length + 2).trim();
      }
    }
    return '';
  }

  function inferLevelTrack(value) {
    var raw = text(value);
    var level = '', track = '';
    var levelMatch = raw.match(/(الأولى|الاولى|أولى|اولى|الثانية|الثانيه|ثانية|الثالثة|الثالثه|ثالثة|الرابعة|الخامسة|1|2|3|4|5)\s*(ثانوي|متوسط|ابتدائي)?/);
    if (levelMatch && /(ثانوي|متوسط|ابتدائي|أولى|اولى|ثانية|ثالثة)/.test(levelMatch[0])) {
      level = levelMatch[0].trim();
    }
    var trackMatch = raw.match(/(علوم تجريبية|علوم|آداب وفلسفة|آداب|اداب|تقني رياضي|رياضيات|تسيير واقتصاد|لغات أجنبية|لغات)/);
    if (trackMatch) track = trackMatch[1];
    return { level: level, track: track, classLabel: raw.trim() };
  }

  function inferDocumentMetadata(fileName, extractedText, defaults) {
    defaults = defaults || {};
    var body = text(extractedText || '');
    var lines = body.split(/\r?\n/).map(function (line) { return line.trim(); }).filter(Boolean);
    var head = lines.slice(0, 80).join('\n');
    var lessonNumber = inferLessonNumber(head) || inferLessonNumber(fileName);
    var kind = documentKindFromName(fileName + ' ' + head.slice(0, 500));
    var title = cleanDocumentTitle(fileName, lessonNumber);
    if (!title || title.length < 3) {
      title = labeledValue(lines, ['عنوان الدرس', 'الدرس', 'النشاط']) || title;
    }
    var classValue = labeledValue(lines, ['القسم', 'المستوى', 'القسم / المستوى']);
    var inferredClass = inferLevelTrack(classValue || fileName);
    var yearMatch = (head + ' ' + fileName).match(/(20\d{2})\s*[-/]\s*(20\d{2})/);
    return {
      kind: kind,
      lessonNumber: lessonNumber,
      title: title || 'درس دون عنوان',
      subject: labeledValue(lines, ['المادة']) || text(defaults.subject || ''),
      stage: text(defaults.stage || ''),
      level: inferredClass.level || text(defaults.level || ''),
      track: inferredClass.track || text(defaults.track || ''),
      classLabel: classValue || inferredClass.classLabel || '',
      domain: labeledValue(lines, ['المجال التعلمي', 'المجال']),
      unit: labeledValue(lines, ['الوحدة التعليمية', 'الوحدة', 'المقطع التعلمي', 'المقطع']),
      schoolYear: yearMatch ? yearMatch[1] + '-' + yearMatch[2] : text(defaults.schoolYear || '')
    };
  }

  function documentFingerprint(fileName, size, dataUrl) {
    var sample = text(dataUrl);
    var material = normalizeSearch(fileName) + '|' + Number(size || 0) + '|' +
      sample.slice(0, 4096) + '|' + sample.slice(Math.max(0, sample.length - 4096));
    var h1 = 0x811c9dc5, h2 = 0x01000193;
    for (var i = 0; i < material.length; i++) {
      var code = material.charCodeAt(i);
      h1 = Math.imul(h1 ^ code, 0x01000193) >>> 0;
      h2 = Math.imul(h2 + code, 0x85ebca6b) >>> 0;
    }
    return 'doc-' + h1.toString(16) + '-' + h2.toString(16) + '-' + Number(size || 0);
  }

  function libraryPairKey(item) {
    item = item || {};
    if (!text(item.lessonNumber).trim()) return '';
    return [text(item.lessonNumber).trim(), normalizeSearch(item.level),
      normalizeSearch(item.track || item.classLabel), normalizeSearch(item.subject),
      text(item.schoolYear).trim()].join('|');
  }

  /* يربط مذكرة وأثرًا برقم الدرس والمستوى والشعبة؛ الملفات من النوع
     نفسه أو بلا رقم تبقى بطاقات مستقلة حتى يراجعها الأستاذ. */
  function groupImportedDocuments(files) {
    var groups = [], byKey = {};
    (files || []).filter(function (file) { return file && file.include !== false; })
      .forEach(function (file) {
        var key = libraryPairKey(file);
        var group = key ? byKey[key] : null;
        if (group && group.files.some(function (row) { return row.kind === file.kind; })) group = null;
        if (!group) {
          group = { key: key || ('single-' + groups.length), files: [] };
          groups.push(group);
          if (key && !byKey[key]) byKey[key] = group;
        }
        group.files.push(file);
      });
    return groups.map(function (group) {
      var first = group.files[0] || {};
      var memo = group.files.find(function (file) { return file.kind !== 'effect'; }) || null;
      var effect = group.files.find(function (file) { return file.kind === 'effect'; }) || null;
      var titled = group.files.find(function (file) {
        return text(file.title).trim() && normalizeSearch(file.title) !== 'درس دون عنوان';
      }) || first;
      return {
        key: group.key, files: group.files, memo: memo, effect: effect,
        lessonNumber: text(first.lessonNumber || ''), title: text(titled.title || 'درس دون عنوان'),
        subject: text(first.subject || ''), stage: text(first.stage || ''),
        level: text(first.level || ''), track: text(first.track || ''),
        classLabel: text(first.classLabel || ''), domain: text(first.domain || ''),
        unit: text(first.unit || ''), schoolYear: text(first.schoolYear || '')
      };
    });
  }

  function documentById(documents, id) {
    if (id === null || id === undefined || id === '') return null;
    return (documents || []).find(function (doc) {
      return doc && String(doc.id) === String(id);
    }) || null;
  }

  function cardDocuments(plan, documents) {
    plan = plan || {};
    return {
      memo: documentById(documents, plan.memoDocumentId || plan.sourceDocumentId),
      effect: documentById(documents, plan.effectDocumentId)
    };
  }

  /* مادة البطاقة للمقارنة: «الإعلام الآلي» هي المعلوماتية. */
  function subjectFold(value) {
    var folded = normalizeSearch(value);
    return folded === 'الاعلام الالي' ? 'المعلوماتيه' : folded;
  }

  function filterLibrary(plans, documents, filters) {
    filters = filters || {};
    var query = normalizeSearch(filters.search);
    var terms = query ? query.split(' ') : [];
    return (plans || []).filter(function (plan) {
      if (!filters.showArchived && plan.archived) return false;
      // افتراضيًا بطاقات المادة النشطة وحدها (الجولة د)؛ البطاقة بلا
      // مادة للمادة الافتراضية، و«إظهار كل المواد» يلغي الفلترة.
      if (filters.subjectName && !filters.showAllSubjects) {
        var planSubject = subjectFold(plan.subject);
        var wanted = subjectFold(filters.subjectName);
        var isDefault = filters.defaultSubjectName
          && wanted === subjectFold(filters.defaultSubjectName);
        if (planSubject ? planSubject !== wanted : !isDefault) return false;
      }
      if (filters.schoolYear && text(plan.schoolYear) !== text(filters.schoolYear)) return false;
      if (filters.classFilter) {
        var wanted = normalizeSearch(filters.classFilter);
        var classText = normalizeSearch([plan.level, plan.track, plan.classLabel].join(' '));
        if (classText.indexOf(wanted) < 0) return false;
      }
      if (terms.length) {
        var docs = cardDocuments(plan, documents);
        var haystack = normalizeSearch(searchableText(plan) + ' ' +
          [docs.memo && docs.memo.fileName, docs.effect && docs.effect.fileName].join(' '));
        if (terms.some(function (term) { return haystack.indexOf(term) < 0; })) return false;
      }
      return true;
    }).slice().sort(function (a, b) {
      if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
      var an = Number(a.lessonNumber), bn = Number(b.lessonNumber);
      var aHas = text(a.lessonNumber).trim() !== '' && Number.isFinite(an);
      var bHas = text(b.lessonNumber).trim() !== '' && Number.isFinite(bn);
      if (aHas && bHas && an !== bn) return an - bn;
      if (aHas !== bHas) return aHas ? -1 : 1;
      return text(a.title).localeCompare(text(b.title), 'ar');
    });
  }

  function recentLibraryCards(plans, limit) {
    return (plans || []).filter(function (plan) { return plan && plan.lastOpenedAt && !plan.archived; })
      .slice().sort(function (a, b) {
        return text(b.lastOpenedAt).localeCompare(text(a.lastOpenedAt));
      }).slice(0, limit || 5);
  }

  function librarySizeBytes(documents) {
    return (documents || []).reduce(function (sum, doc) {
      if (!doc) return sum;
      if (Number(doc.size) > 0) return sum + Number(doc.size);
      var data = text(doc.dataUrl);
      var base64 = data.indexOf(',') >= 0 ? data.slice(data.indexOf(',') + 1) : '';
      return sum + Math.floor(base64.length * 3 / 4);
    }, 0);
  }

  function formatBytes(bytes) {
    var value = Number(bytes) || 0;
    if (value < 1024) return value + ' بايت';
    if (value < 1024 * 1024) return (value / 1024).toFixed(1) + ' كيلوبايت';
    return (value / (1024 * 1024)).toFixed(1) + ' ميغابايت';
  }

  global.TeacherAssistantLessonPlans = {
    FIELDS: FIELDS, SECTION_LABELS: SECTION_LABELS,
    normalizeSearch: normalizeSearch, stageKey: stageKey,
    filterLessonPlans: filterLessonPlans, filterOptions: filterOptions,
    nextSchoolYear: nextSchoolYear, copyForNewSchoolYear: copyForNewSchoolYear,
    pickTimetableSlot: pickTimetableSlot, lessonItemsText: lessonItemsText,
    completionStatus: completionStatus, lastUse: lastUse,
    buildPrintPages: buildPrintPages, escapeHtml: escapeHtml,
    documentKindFromName: documentKindFromName, inferLessonNumber: inferLessonNumber,
    inferDocumentMetadata: inferDocumentMetadata, documentFingerprint: documentFingerprint,
    libraryPairKey: libraryPairKey, groupImportedDocuments: groupImportedDocuments,
    cardDocuments: cardDocuments, filterLibrary: filterLibrary,
    recentLibraryCards: recentLibraryCards, librarySizeBytes: librarySizeBytes,
    formatBytes: formatBytes
  };
})(typeof window !== 'undefined' ? window : globalThis);
