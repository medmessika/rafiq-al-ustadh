/* رفيق الأستاذ — منطق قسم الإحصاءات والمتابعة واستيراد ملف الرقمنة.
   دوال نقية قابلة للاختبار: قراءة بنية وثيقة حجز النقاط، تحليل النتائج
   من الملف مباشرة، مطابقة التلاميذ وبناء خطة تحديث بعد موافقة الأستاذ. */
(function (global) {
  'use strict';

  /* الشفهي مكون مستقل عن التطبيقي (الجولة ج): عمود صريح باسمه،
     ورمز 02 في وثيقة حجز النقاط يبقى «المكون العملي» يُحسم نوعه
     بمكونات مادة الملف عند المعاينة (تطبيقي للمخبر، شفهي للأدبية). */
  var GRADE_FIELDS = [
    { key: 'continuous', field: 'continuousScore', label: 'التقييم المستمر' },
    { key: 'practical', field: 'practicalScore', label: 'الأعمال التطبيقية' },
    { key: 'oral', field: 'oralScore', label: 'التعبير الشفوي' },
    { key: 'test', field: 'testScore', label: 'معدل الفروض' },
    { key: 'exam', field: 'examScore', label: 'الاختبار' }
  ];

  function toLatinDigits(value) {
    return String(value == null ? '' : value)
      .replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/[۰-۹]/g, function (d) { return String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d)); })
      .replace(/٫/g, '.').replace(/٬/g, '');
  }

  function normalizeText(value) {
    return toLatinDigits(value)
      .toLowerCase()
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[^a-z0-9؀-ۿ]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  var EMPTY_MARKERS = ['', '-', '—', '–', '/', 'غ', 'غياب', 'غائب', 'معفى', 'معفي', 'absent', 'exempt', 'n/a', 'na', 'null', 'غير منجز'];

  /* الخانة الفارغة ليست صفرًا، والصفر الحقيقي علامة صحيحة،
     والقيم غير الرقمية أو خارج 0–20 تُصنف غير صالحة ولا تُحدَّث. */
  function parseGradeCell(value) {
    if (value === null || value === undefined) return { value: null, status: 'empty', raw: value };
    if (typeof value === 'number') {
      return Number.isFinite(value) && value >= 0 && value <= 20
        ? { value: Math.round(value * 100) / 100, status: 'ok', raw: value }
        : { value: null, status: 'invalid', raw: value };
    }
    var text = toLatinDigits(value).trim();
    if (EMPTY_MARKERS.indexOf(normalizeText(text)) >= 0 || EMPTY_MARKERS.indexOf(text.toLowerCase()) >= 0) {
      return { value: null, status: 'empty', raw: value };
    }
    var cleaned = text.replace(/\/\s*(?:20|10)\s*$/, '').replace(/\s+/g, '').replace(',', '.');
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(cleaned)) return { value: null, status: 'invalid', raw: value };
    var n = Number(cleaned);
    if (!Number.isFinite(n) || n < 0 || n > 20) return { value: null, status: 'invalid', raw: value };
    return { value: Math.round(n * 100) / 100, status: 'ok', raw: value };
  }

  function gradeValue(value) {
    var parsed = parseGradeCell(value);
    return parsed.status === 'ok' ? parsed.value : null;
  }

  /* مرادفات الأعمدة. الرموز الرقمية لوثيقة حجز النقاط:
     01 تقييم مستمر، 02 أعمال تطبيقية/تعبير شفوي، 03 معدل الفروض، 09 الاختبار. */
  var COLUMN_SYNONYMS = [
    ['regId', ['رقم التعريف', 'رقم تعريف التلميذ', 'رقم التسجيل', 'matricule', 'identifiant', 'registration', 'student id']],
    ['lastName', ['اللقب', 'nom', 'last name', 'surname']],
    ['firstName', ['الاسم', 'prenom', 'prénom', 'first name']],
    ['fullName', ['الاسم الكامل', 'اسم التلميذ', 'اللقب والاسم', 'الاسم واللقب', 'التلميذ', 'student name', 'full name']],
    ['birthDate', ['تاريخ الميلاد', 'date_n', 'date naissance', 'date de naissance', 'birth date', 'birthdate']],
    ['continuous', ['التقييم المستمر', 'التقويم المستمر', 'تقويم مستمر', 'تقييم مستمر', 'تقويم النشاطات', 'تقييم النشاطات', 'continuous', '01']],
    ['practical', ['أعمال تطبيقية', 'اعمال تطبيقية', 'التطبيقي', 'practical', '02']],
    ['oral', ['التعبير الشفوي', 'تعبير شفوي', 'الشفهي', 'شفهي', 'oral']],
    ['test', ['معدل الفروض', 'الفروض', 'فرض', 'devoir', 'test', '03', '04']],
    ['exam', ['الاختبار', 'اختبار', 'composition', 'exam', '09']],
    ['appreciation', ['التقديرات', 'التقدير', 'obs', 'appreciation']],
    ['guidance', ['الارشادات', 'الإرشادات', 'الارشاد', 'الإرشاد', 'cons', 'guidance']],
    ['group', ['الفوج التربوي', 'الفوج', 'القسم', 'group', 'class']],
    ['subject', ['المادة', 'subject', 'matiere', 'matière']],
    ['term', ['الفصل', 'term', 'trimestre']]
  ];

  function matchHeaderCell(cell) {
    var normalized = normalizeText(cell);
    if (!normalized) return null;
    var raw = toLatinDigits(cell).trim();
    for (var i = 0; i < COLUMN_SYNONYMS.length; i++) {
      var field = COLUMN_SYNONYMS[i][0], synonyms = COLUMN_SYNONYMS[i][1];
      for (var j = 0; j < synonyms.length; j++) {
        var synonym = synonyms[j];
        if (/^\d+$/.test(synonym)) {
          if (raw === synonym || raw === String(Number(synonym))) return field;
        } else if (normalized === normalizeText(synonym) || normalized.indexOf(normalizeText(synonym)) >= 0) {
          return field;
        }
      }
    }
    return null;
  }

  function mapHeaderRow(row) {
    var mapping = {}, recognized = [], unrecognized = [];
    (row || []).forEach(function (cell, index) {
      var text = String(cell == null ? '' : cell).trim();
      if (!text) return;
      var field = matchHeaderCell(text);
      if (field && mapping[field] === undefined) { mapping[field] = index; recognized.push({ index: index, header: text, field: field }); }
      else if (!field) unrecognized.push({ index: index, header: text });
    });
    return { mapping: mapping, recognized: recognized, unrecognized: unrecognized };
  }

  function headerScore(mapped) {
    var fields = Object.keys(mapped.mapping);
    var gradeCount = GRADE_FIELDS.filter(function (g) { return mapped.mapping[g.key] !== undefined; }).length;
    var identity = (mapped.mapping.regId !== undefined ? 2 : 0) +
      ((mapped.mapping.lastName !== undefined || mapped.mapping.fullName !== undefined) ? 2 : 0) +
      (mapped.mapping.firstName !== undefined ? 1 : 0);
    return identity + gradeCount * 3 + Math.min(fields.length, 6) * 0.1;
  }

  /* يختار أفضل صف ترويسة ويدمج الصف المجاور إن كان ترويسة مكمّلة
     (الصف الرمزي الفرنسي + الصف العربي في وثيقة حجز النقاط). */
  function detectHeader(matrix) {
    var limit = Math.min(matrix.length, 30), best = null;
    for (var i = 0; i < limit; i++) {
      var mapped = mapHeaderRow(matrix[i]);
      var score = headerScore(mapped);
      if (score < 5) continue;
      var candidates = [{ start: i, end: i, mapped: mapped, score: score }];
      [i - 1, i + 1].forEach(function (j) {
        if (j < 0 || j >= limit) return;
        var other = mapHeaderRow(matrix[j]);
        if (headerScore(other) < 5) return;
        var merged = { mapping: {}, recognized: [], unrecognized: [] };
        [mapped, other].forEach(function (part) {
          Object.keys(part.mapping).forEach(function (field) {
            if (merged.mapping[field] === undefined) merged.mapping[field] = part.mapping[field];
          });
          merged.recognized = merged.recognized.concat(part.recognized);
        });
        candidates.push({ start: Math.min(i, j), end: Math.max(i, j), mapped: merged, score: headerScore(merged) + 1 });
      });
      candidates.forEach(function (candidate) {
        if (!best || candidate.score > best.score) best = candidate;
      });
    }
    return best;
  }

  function isHeaderLikeRow(row, mapping) {
    if ((row || []).some(function (cell) { return typeof cell === 'number'; })) return false;
    var nonEmpty = (row || []).filter(function (cell) { return String(cell == null ? '' : cell).trim() !== ''; });
    var mapped = mapHeaderRow(row);
    return mapped.recognized.length >= 4 && mapped.recognized.length / Math.max(1, nonEmpty.length) >= 0.6 &&
      headerScore(mapped) >= 5 && Object.keys(mapping).some(function (field) { return mapped.mapping[field] !== undefined; });
  }


  /* رقمنة المتوسط (1.6.92): رمز القسم 2+المستوى+رقم الفوج
     (2100003 ← «1 متوسط 3»)، ورمزا المادة 12 المعلوماتية و10
     علوم الطبيعة والحياة في ملفي زميلي المتوسط الحقيقيين
     ويُستعملان احتياطيًا فقط إن غاب اسم المادة نصيًا من سطر
     الوصف. أكواد غير المتوسط لا تُفك. */
  var MIDDLE_SUBJECT_CODES = { '12': 'المعلوماتية', '10': 'علوم الطبيعة والحياة' };
  function middleClassNameFromCode(code) {
    var match = String(code == null ? '' : code).trim().match(/^2([1-4])0*(\d+)$/);
    return match ? match[1] + ' متوسط ' + Number(match[2]) : '';
  }

  function extractSheetMeta(matrix, headerStart, sheetName) {
    var lines = [];
    for (var i = 0; i < headerStart; i++) {
      var line = (matrix[i] || []).map(function (c) { return String(c == null ? '' : c).trim(); }).filter(Boolean).join(' ');
      if (line) lines.push(line);
    }
    var text = lines.join(' \n ');
    var meta = { institution: '', schoolYear: '', term: '', subject: '', groupName: '', groupCode: '', subjectCode: '', level: '', track: '' };
    lines.forEach(function (line) {
      if (!meta.institution && /(ثانويه|ثانوية|متوسطه|متوسطة|ابتدائيه|ابتدائية|مدرسه|مدرسة|lycée|college|école)/i.test(normalizeText(line) + ' ' + line) && !/وزاره|وزارة|مديريه|مديرية|جمهوريه|جمهورية/.test(normalizeText(line))) meta.institution = line;
    });
    var year = text.match(/(20\d{2})\s*[-/]\s*(20\d{2})/);
    if (year) meta.schoolYear = year[1] + '-' + year[2];
    var termMatch = normalizeText(text).match(/الفصل (الاول|الثاني|الثالث)/);
    if (termMatch) meta.term = 'الفصل ' + termMatch[1].replace('الاول', 'الأول');
    var descriptive = lines.filter(function (l) { return /الفوج|ماده|مادة/.test(normalizeText(l)); })[0] || '';
    if (descriptive) {
      var subjectMatch = descriptive.match(/مادة\s*[:：]?\s*(.+)$/);
      if (subjectMatch) meta.subject = subjectMatch[1].trim();
      var groupMatch = descriptive.match(/الفوج التربوي\s*[:：]?\s*(.+?)(?=\s*مادة\s*[:：]|$)/);
      if (groupMatch) meta.groupName = groupMatch[1].replace(/\s+/g, ' ').trim();
    }
    if (!meta.groupName && sheetName && !/^\d+$/.test(String(sheetName).trim())) meta.groupName = String(sheetName).trim();
    if (sheetName && /^\d+$/.test(String(sheetName).trim())) meta.groupCode = String(sheetName).trim();
    for (var r = 0; r < headerStart; r++) {
      var cells = (matrix[r] || []).map(function (c) { return String(c == null ? '' : c).trim(); });
      if (cells.length >= 3 && /^\d{5,}$/.test(cells[0]) && /^\d+$/.test(cells[1])) {
        meta.groupCode = meta.groupCode || cells[0];
        if (cells[2]) meta.subjectCode = cells[2];
      }
    }
    var normalizedGroup = normalizeText(meta.groupName);
    if (/ثانوي/.test(normalizedGroup)) meta.level = 'high';
    else if (/متوسط/.test(normalizedGroup)) meta.level = 'middle';
    else if (/ابتدائي/.test(normalizedGroup)) meta.level = 'primary';
    var primaryMatch = String(meta.groupCode||'').trim().match(/^1([1-5])0*(\d+)$/);
    if (primaryMatch) { meta.level='primary'; meta.groupName=primaryMatch[1]+' ابتدائي '+Number(primaryMatch[2]); }
    var middleName = middleClassNameFromCode(meta.groupCode);
    if (middleName) {
      meta.level = 'middle';
      meta.groupName = middleName;
      if (!meta.subject && MIDDLE_SUBJECT_CODES[String(meta.subjectCode).trim()]) {
        meta.subject = MIDDLE_SUBJECT_CODES[String(meta.subjectCode).trim()];
      }
    }
    meta.track = meta.groupName;
    return meta;
  }

  function cellAt(row, index) { return index === undefined || index < 0 ? '' : row[index]; }

  function parseSheet(sheet) {
    var matrix = sheet.matrix || [];
    var header = detectHeader(matrix);
    if (!header) {
      var emptySheet = !matrix.some(function (row) {
        return (row || []).some(function (cell) { return String(cell == null ? '' : cell).trim() !== ''; });
      });
      return { name: sheet.name, count: 0, rows: [], empty: emptySheet, error: 'لم يتم التعرف على عناوين البيانات', recognized: [], unrecognized: [], meta: extractSheetMeta(matrix, Math.min(matrix.length, 10), sheet.name), componentCounts: {}, invalidCount: 0, duplicateCount: 0, missingCount: 0, selected: false };
    }
    var mapping = header.mapped.mapping;
    var meta = extractSheetMeta(matrix, header.start, sheet.name);
    var rows = [], invalidRows = 0, seen = {}, duplicates = 0;
    for (var r = header.end + 1; r < matrix.length; r++) {
      var rawRow = matrix[r] || [];
      if (rawRow.every(function (c) { return String(c == null ? '' : c).trim() === ''; })) continue;
      if (isHeaderLikeRow(rawRow, mapping)) continue;
      var last = String(cellAt(rawRow, mapping.lastName) || '').trim();
      var first = String(cellAt(rawRow, mapping.firstName) || '').trim();
      var name = String(cellAt(rawRow, mapping.fullName) || '').trim() || [last, first].filter(Boolean).join(' ').trim();
      var regId = toLatinDigits(cellAt(rawRow, mapping.regId)).trim().replace(/\.0$/, '');
      var grades = {}, statuses = {}, raw = {}, invalidFields = [], missingFields = [];
      GRADE_FIELDS.forEach(function (g) {
        var cell = mapping[g.key] === undefined ? '' : rawRow[mapping[g.key]];
        var parsed = parseGradeCell(cell);
        grades[g.key] = parsed.value; statuses[g.key] = parsed.status; raw[g.key] = cell;
        if (parsed.status === 'invalid') invalidFields.push(g.key);
        if (parsed.status === 'empty') missingFields.push(g.key);
      });
      if (!name) { if (regId || GRADE_FIELDS.some(function (g) { return grades[g.key] !== null; })) invalidRows++; continue; }
      var groupName = String(cellAt(rawRow, mapping.group) || '').trim() || meta.groupName || String(sheet.name);
      var subject = String(cellAt(rawRow, mapping.subject) || '').trim() || meta.subject;
      var term = String(cellAt(rawRow, mapping.term) || '').trim() || meta.term;
      var key = (regId ? 'reg:' + regId : 'name:' + normalizeText(name) + '|' + normalizeText(groupName)) + '|' + normalizeText(subject);
      var duplicate = !!seen[key]; if (duplicate) duplicates++; seen[key] = true;
      rows.push({
        sourceSheet: sheet.name, sourceRow: r + 1, name: name, lastName: last, firstName: first,
        regId: regId, birthDate: String(cellAt(rawRow, mapping.birthDate) || '').trim(),
        groupName: groupName, groupCode: meta.groupCode, subject: subject, term: term,
        schoolYear: meta.schoolYear, institution: meta.institution, level: meta.level,
        continuous: grades.continuous, practical: grades.practical, oral: grades.oral, test: grades.test, exam: grades.exam,
        componentColumns: { practical: mapping.practical, oral: mapping.oral },
        appreciation: String(cellAt(rawRow, mapping.appreciation) || '').trim(),
        guidance: String(cellAt(rawRow, mapping.guidance) || '').trim(),
        statuses: statuses, raw: raw, invalidFields: invalidFields, missingFields: missingFields,
        duplicate: duplicate
      });
    }
    var componentCounts = {};
    GRADE_FIELDS.forEach(function (g) { componentCounts[g.key] = rows.filter(function (row) { return row[g.key] !== null; }).length; });
    var recognizedFields = {};
    header.mapped.recognized.forEach(function (item) { recognizedFields[item.field] = item.header; });
    return {
      name: sheet.name, count: rows.length, rows: rows, meta: meta, headerRow: header.start + 1,
      recognized: Object.keys(recognizedFields).map(function (f) { return { field: f, header: recognizedFields[f] }; }),
      unrecognized: header.mapped.unrecognized, componentCounts: componentCounts,
      invalidCount: invalidRows + rows.filter(function (row) { return row.invalidFields.length; }).length,
      duplicateCount: duplicates,
      missingCount: rows.filter(function (row) { return row.missingFields.length; }).length,
      selected: rows.length > 0
    };
  }

  function parseWorkbookMatrices(sheets) {
    var parsedSheets = (sheets || []).map(parseSheet).filter(function (sheet) { return !sheet.empty; });
    var rows = [];
    parsedSheets.forEach(function (sheet) { rows = rows.concat(sheet.rows); });
    var subjects = unique(rows.map(function (r) { return r.subject; }).filter(Boolean));
    var terms = unique(rows.map(function (r) { return r.term; }).filter(Boolean));
    var warnings = [];
    if (subjects.length > 1) warnings.push('يحتوي الملف على أكثر من مادة: ' + subjects.join('، '));
    if (terms.length > 1) warnings.push('يحتوي الملف على أكثر من فصل: ' + terms.join('، '));
    var noGradeSheets = parsedSheets.filter(function (sheet) {
      return sheet.count && GRADE_FIELDS.every(function (g) { return !sheet.componentCounts[g.key]; });
    });
    if (noGradeSheets.length > 3) {
      warnings.push('لم تُقرأ أي علامة بعد من ' + noGradeSheets.length + ' ورقة (خانات العلامات فارغة في الملف، والفارغ لا يُحسب صفرًا).');
    } else {
      noGradeSheets.forEach(function (sheet) {
        warnings.push('لم تُقرأ أي علامة من ورقة «' + sheet.name + '»؛ تحقق من أعمدة النقاط.');
      });
    }
    return {
      rows: rows, sheets: parsedSheets, warnings: warnings,
      meta: {
        institution: firstValue(parsedSheets, 'institution'), schoolYear: firstValue(parsedSheets, 'schoolYear'),
        term: terms[0] || '', subject: subjects[0] || '', subjects: subjects, terms: terms
      }
    };
  }

  function firstValue(sheets, key) {
    for (var i = 0; i < sheets.length; i++) if (sheets[i].meta && sheets[i].meta[key]) return sheets[i].meta[key];
    return '';
  }
  function unique(list) { return list.filter(function (v, i) { return list.indexOf(v) === i; }); }

  function resolveRule(rule, row) {
    if (typeof rule === 'function') return rule(row) || {};
    if (rule && row && row.level && rule[row.level]) return rule[row.level];
    return rule || { continuous: 1, practical: 1, test: 1, exam: 2 };
  }


  /* معدل مادة المتوسط في تحليل الرقمنة: [(المستمر+الفرض)÷2 +
     الاختبار×2]÷3، والتطبيقي/الشفهي المفعّلان داخل المستمر،
     والمستمر فقط بوزن فرض/اختبار صفر. الناقص لا يُحسب صفرًا. */
  function middleRowAverage(row, r) {
    var missing = [];
    var weight = function (key, fallback) {
      var w = Number(r[key]);
      return Number.isFinite(w) && w >= 0 ? w : fallback;
    };
    var continuousParts = [];
    [['continuous', weight('continuous', 1), 'التقييم المستمر', true],
     ['practical', weight('practical', 0), 'الأعمال التطبيقية', !!r.requirePractical],
     ['oral', weight('oral', 0), 'التعبير الشفوي', !!r.requireOral]].forEach(function (pair) {
      if (pair[1] <= 0) return;
      var value = gradeValue(row[pair[0]]);
      if (value === null) { if (pair[3]) missing.push(pair[2]); }
      else continuousParts.push([value, pair[1]]);
    });
    var testWeight = weight('test', 1), examWeight = weight('exam', 2);
    var testValue = gradeValue(row.test), examValue = gradeValue(row.exam);
    if (testWeight > 0 && testValue === null) missing.push('معدل الفروض');
    if (examWeight > 0 && examValue === null) missing.push('الاختبار');
    if (missing.length || !continuousParts.length) {
      return { average: null, complete: false, missing: missing };
    }
    var effContinuous = continuousParts.reduce(function (sum, p) { return sum + p[0] * p[1]; }, 0) /
      continuousParts.reduce(function (sum, p) { return sum + p[1]; }, 0);
    if (testWeight <= 0 && examWeight <= 0) {
      return { average: Math.round(effContinuous * 100) / 100, complete: true, missing: [] };
    }
    var continuousWeight = weight('continuous', 1);
    var partDenominator = continuousWeight + testWeight;
    var continuousPart = partDenominator > 0
      ? (effContinuous * continuousWeight + (testValue || 0) * testWeight) / partDenominator
      : effContinuous;
    var value = (continuousPart + (examValue || 0) * examWeight) / (1 + examWeight);
    return { average: Math.round(value * 100) / 100, complete: true, missing: [] };
  }

  function primaryRowAverage(row,r){
    var subject=String(row.subject||'').trim();
    var continuousOnly=['التربية التشكيلية','التربية الفنية','التربية الموسيقية','التربية البدنية والرياضية'].indexOf(subject)!==-1;
    var hasContinuous=['اللغة العربية','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','الرياضيات'].indexOf(subject)!==-1||continuousOnly;
    var missing=[],parts=[];
    var cw=Number(r.continuous); if(!Number.isFinite(cw)||cw<0)cw=1;
    var ew=Number(r.exam); if(!Number.isFinite(ew)||ew<0)ew=1;
    if(hasContinuous){var cv=gradeValue(row.continuous); if(cv===null||cv>10)missing.push('التقييم المستمر'); else parts.push([cv,cw]);}
    if(!continuousOnly){var ev=gradeValue(row.exam); if(ev===null||ev>10)missing.push('الاختبار'); else parts.push([ev,ew]);}
    if(missing.length||!parts.length)return{average:null,complete:false,missing:missing};
    var den=parts.reduce(function(a,p){return a+p[1];},0);
    var value=parts.reduce(function(a,p){return a+p[0]*p[1];},0)/den;
    return{average:Math.round(value*100)/100,complete:true,missing:[]};
  }
  function rowAverage(row, rule) {
    var r = resolveRule(rule, row), parts = [], missing = [];
    if (r.formula === 'primary') return primaryRowAverage(row, r);
    if (r.formula === 'middle') return middleRowAverage(row, r);
    GRADE_FIELDS.forEach(function (g) {
      var weight = Number(r[g.key]) || 0;
      if (weight <= 0) return;
      /* الشفهي لا يُطلب ممن لا عمود له في الملف/المادة: يدخل إن
         وُجدت قيمته أو طلبته قاعدة المادة صراحة. */
      if (g.key === 'oral' && !r.requireOral && gradeValue(row.oral) === null) return;
      var value = gradeValue(row[g.key]);
      if (value === null) missing.push(g.label); else parts.push([value, weight]);
    });
    if (missing.length || !parts.length) return { average: null, complete: false, missing: missing };
    var denominator = parts.reduce(function (s, p) { return s + p[1]; }, 0);
    var value = parts.reduce(function (s, p) { return s + p[0] * p[1]; }, 0) / denominator;
    return { average: Math.round(value * 100) / 100, complete: true, missing: [] };
  }

  function fmt(value) { return value === null || value === undefined || !Number.isFinite(Number(value)) ? '—' : Number(value).toFixed(2); }

  function analyzeRows(inputRows, rule, groupName) {
    var rows = (inputRows || []).map(function (row) {
      var result = rowAverage(row, rule);
      return {
        id: row.id !== undefined ? row.id : (row.regId || row.name), name: row.name || '—',
        groupName: row.groupName || groupName || '', regId: row.regId || '',
        continuous: gradeValue(row.continuous), practical: gradeValue(row.practical), oral: gradeValue(row.oral),
        test: gradeValue(row.test), exam: gradeValue(row.exam),
        appAverage: result.average, average: result.average, complete: result.complete, missing: result.missing,
        appreciation: row.appreciation || '', guidance: row.guidance || ''
      };
    });
    var completeRows = rows.filter(function (r) { return r.complete; });
    var values = completeRows.map(function (r) { return r.average; }).sort(function (a, b) { return a - b; });
    var sum = values.reduce(function (a, b) { return a + b; }, 0);
    var average = values.length ? sum / values.length : 0;
    var median = values.length ? (values.length % 2 ? values[(values.length - 1) / 2] : (values[values.length / 2 - 1] + values[values.length / 2]) / 2) : 0;
    var deviation = values.length ? Math.sqrt(values.reduce(function (a, b) { return a + Math.pow(b - average, 2); }, 0) / values.length) : 0;
    var isPrimary = resolveRule(rule, rows[0]).formula==='primary' || (inputRows[0]&&inputRows[0].level==='primary');
    var passMark = isPrimary ? 5 : 10;
    var passed = values.filter(function (v) { return v >= passMark; }).length;
    var components = GRADE_FIELDS.concat([{ key: 'average', label: 'معدل المادة' }]).map(function (g) {
      var list = rows.map(function (r) { return r[g.key]; }).filter(function (v) { return v !== null && v !== undefined && Number.isFinite(Number(v)); }).map(Number);
      var avg = list.length ? list.reduce(function (a, b) { return a + b; }, 0) / list.length : null;
      return { key: g.key, label: g.label, average: fmt(avg), averageValue: avg, count: list.length };
    });
    components = components.filter(function (c) { return c.key !== 'oral' || c.count > 0 || resolveRule(rule, rows[0]).requireOral; });
    var ranges = isPrimary ? [['أقل من 4',0,4,'#d95f59'],['من 4 إلى أقل من 5',4,5,'#e5a23c'],['من 5 إلى أقل من 6',5,6,'#3d8aa8'],['من 6 إلى أقل من 7',6,7,'#367b91'],['من 7 إلى أقل من 8',7,8,'#238b84'],['من 8 إلى أقل من 9',8,9,'#177d70'],['من 9 إلى 10',9,10.01,'#0d665d']] : [['أقل من 8', 0, 8, '#d95f59'], ['من 8 إلى أقل من 10', 8, 10, '#e5a23c'], ['من 10 إلى أقل من 12', 10, 12, '#3d8aa8'], ['من 12 إلى أقل من 14', 12, 14, '#367b91'], ['من 14 إلى أقل من 16', 14, 16, '#238b84'], ['من 16 إلى أقل من 18', 16, 18, '#177d70'], ['من 18 إلى 20', 18, 20.01, '#0d665d']];
    var distribution = ranges.map(function (range) {
      var count = values.filter(function (v) { return v >= range[1] && v < range[2]; }).length;
      return { label: range[0], count: count, percent: values.length ? Number((count / values.length * 100).toFixed(1)) : 0, color: range[3] };
    });
    function present(row) {
      return Object.assign({}, row, {
        continuous: fmt(row.continuous), practical: fmt(row.practical), oral: fmt(row.oral), test: fmt(row.test), exam: fmt(row.exam),
        appAverage: fmt(row.average)
      });
    }
    var topStudents = completeRows.slice().sort(function (a, b) { return b.average - a.average; }).slice(0, 5).map(present);
    var belowTen = completeRows.filter(function (r) { return r.average < passMark; }).sort(function (a, b) { return a.average - b.average; }).map(present);
    var reviewRows = rows.filter(function (r) { return !r.complete; }).map(present);
    var insights = [];
    if (!values.length) insights.push('لا توجد معدلات مكتملة كافية لإنتاج قراءة إحصائية.');
    else {
      insights.push('نسبة النجاح في السجلات المكتملة: ' + (passed / values.length * 100).toFixed(1) + '% (' + passed + ' من ' + values.length + ').');
      if (reviewRows.length) insights.push('توجد ' + reviewRows.length + ' حالة ناقصة مستبعدة من المعدلات؛ أكمل علاماتها قبل الحكم على النتائج.');
      if (passed / values.length >= 0.8) insights.push('نسبة النجاح مرتفعة؛ يمكن تخصيص أنشطة إثرائية للمتفوقين.');
      if (belowTen.length) insights.push('توجد ' + belowTen.length + ' حالة مكتملة أقل من ' + passMark + ' وتحتاج إلى حصص معالجة قصيرة ومتابعة فردية.');
      var borderline = values.filter(function (v) { return v >= passMark-1 && v < passMark; }).length;
      if (borderline) insights.push('توجد ' + borderline + ' حالة حدّية بين ' + (passMark-1) + ' و' + passMark + '؛ دعم مركّز قد ينقلها إلى النجاح.');
      if (deviation > 3) insights.push('يوجد تفاوت ملحوظ بين المعدلات (انحراف معياري ' + deviation.toFixed(2) + ')؛ يوصى بأنشطة متدرجة حسب مستوى التلاميذ.');
      var lowest = components.filter(function (c) { return c.key !== 'average' && c.averageValue !== null; }).sort(function (a, b) { return a.averageValue - b.averageValue; })[0];
      if (lowest) insights.push('أدنى متوسط بين مكونات التقييم هو ' + lowest.label + ' بقيمة ' + lowest.average + '/' + (isPrimary?10:20) + ' من ' + lowest.count + ' علامة؛ يوصى بإعادة معالجة المفاهيم المرتبطة به.');
    }
    return {
      groupName: groupName || 'جميع الأقسام', rows: rows, completeRows: completeRows,
      completeCount: completeRows.length, missingCount: rows.length - completeRows.length,
      average: average.toFixed(2), median: median.toFixed(2), deviation: deviation.toFixed(2),
      highest: values.length ? Math.max.apply(null, values).toFixed(2) : '—',
      lowest: values.length ? Math.min.apply(null, values).toFixed(2) : '—',
      passed: passed, failed: Math.max(0, values.length - passed),
      successRate: values.length ? (passed / values.length * 100).toFixed(1) : '0.0',
      distribution: distribution, components: components, topStudents: topStudents,
      belowTen: belowTen, reviewRows: reviewRows, insights: insights,
      cards: [
        { label: 'عدد التلاميذ', value: rows.length, caption: 'في النطاق المحدد' },
        { label: 'المتوسط', value: average.toFixed(2), caption: 'من المعدلات المكتملة' },
        { label: 'نسبة النجاح', value: (values.length ? (passed / values.length * 100).toFixed(1) : '0.0') + '%', caption: passed + ' من ' + values.length + ' مكتمل' },
        { label: 'الوسيط', value: median.toFixed(2), caption: 'الانحراف المعياري ' + deviation.toFixed(2) }
      ]
    };
  }

  function analyzeByGroup(rows, rule) {
    var groups = {};
    (rows || []).forEach(function (row) {
      var key = row.groupName || row.sourceSheet || 'بدون قسم';
      if (!groups[key]) groups[key] = [];
      groups[key].push(row);
    });
    var analyses = Object.keys(groups).map(function (name) { return analyzeRows(groups[name], rule, name); });
    var comparison = analyses.map(function (a) {
      var component = {};
      a.components.forEach(function (c) { component[c.key] = c.average; });
      return { groupName: a.groupName, count: a.rows.length, completeCount: a.completeCount, average: a.average, median: a.median, deviation: a.deviation, successRate: a.successRate, passed: a.passed, failed: a.failed, components: component };
    }).sort(function (a, b) { return Number(b.average) - Number(a.average); });
    return { overall: analyzeRows(rows || [], rule, 'جميع الأقسام'), groups: analyses, comparison: comparison };
  }

  /* تطبيع أسماء الأقسام: توحيد صياغات المستوى والشعبة والأرقام
     حتى يرتبط قسم ملف الرقمنة بقسم التطبيق رغم اختلاف الصياغة،
     مثل «أولى ثانوي جذع مشترك علوم وتكنولوجيا 3» و«1 ثانوي علوم 3». */
  var GROUP_WORD_MAP = {
    'اولي': '1', 'الاولي': '1', 'اول': '1', 'ثانيه': '2', 'الثانيه': '2', 'ثاني': '2',
    'ثالثه': '3', 'الثالثه': '3', 'ثالث': '3', 'رابعه': '4', 'الرابعه': '4', 'رابع': '4',
    'خامسه': '5', 'الخامسه': '5', 'خامس': '5', 'سادسه': '6', 'السادسه': '6', 'سادس': '6',
    'سابعه': '7', 'ثامنه': '8', 'تاسعه': '9',
    'ثانوي': 'ثانوي', 'ثانويه': 'ثانوي', 'متوسط': 'متوسط', 'متوسطه': 'متوسط',
    'ابتدايي': 'ابتدايي', 'ابتداييه': 'ابتدايي',
    'علوم': 'علوم', 'علمي': 'علوم', 'تكنولوجيا': 'علوم', 'تجريبيه': 'علوم', 'تجريبي': 'علوم',
    'اداب': 'اداب', 'ادبي': 'اداب', 'فلسفه': 'اداب', 'لغات': 'لغات', 'اجنبيه': 'لغات',
    'رياضيات': 'رياضيات', 'تقني': 'تقني', 'تسيير': 'تسيير', 'اقتصاد': 'تسيير'
  };
  var GROUP_STOP_WORDS = ['جذع', 'جدع', 'مشترك', 'فوج', 'الفوج', 'قسم', 'القسم', 'شعبه', 'الشعبه', 'مستوى', 'المستوى', 'سنه', 'السنه', 'تربوي', 'التربوي'];
  function groupTokens(value) {
    return normalizeText(value).split(' ').filter(Boolean).map(function (token) {
      var t = token.replace(/^ال/, '').replace(/^و(?=تكنولوجيا|علوم|اداب|لغات)/, '');
      if (GROUP_WORD_MAP[token]) return GROUP_WORD_MAP[token];
      if (GROUP_WORD_MAP[t]) return GROUP_WORD_MAP[t];
      return t;
    }).filter(function (t) { return GROUP_STOP_WORDS.indexOf(t) === -1; });
  }
  function groupKey(value) {
    var tokens = groupTokens(value);
    return tokens.filter(function (t, i) { return tokens.indexOf(t) === i; }).sort().join(' ');
  }
  function groupMatches(importedGroup, appGroupName, appGroup) {
    var fa=groupFingerprint(importedGroup);
    var fb=groupFingerprint(appGroupName)||(appGroup?groupFingerprint(appGroup.sourceName)||groupFingerprint(appGroup.shortName):null);
    if (fa&&fb) return fa.key===fb.key;
    var a = normalizeText(importedGroup), b = normalizeText(appGroupName);
    if (appGroup && appGroup.code && String(appGroup.code) === String(importedGroup || '').trim()) return true;
    if (appGroup && appGroup.sourceName && normalizeText(appGroup.sourceName) === a && a) return true;
    if (!a || !b) return false;
    if (a === b || a.indexOf(b) >= 0 || b.indexOf(a) >= 0) return true;
    var ka = groupKey(importedGroup), kb = groupKey(appGroupName);
    if (ka && ka === kb) return true;
    var aTokens = ka.split(' ').filter(Boolean), bTokens = kb.split(' ').filter(Boolean);
    var aNums = aTokens.filter(function (t) { return /^\d+$/.test(t); });
    var bNums = bTokens.filter(function (t) { return /^\d+$/.test(t); });
    /* أرقام المستوى والفوج يجب أن تتفق إن وُجدت في الطرفين. */
    if (aNums.length && bNums.length && aNums.join(',') !== bNums.join(',')) return false;
    var shared = aTokens.filter(function (t) { return bTokens.indexOf(t) >= 0; });
    var smaller = Math.min(aTokens.length, bTokens.length);
    return smaller > 0 && shared.length >= Math.max(1, smaller - 1) && shared.length >= 2;
  }


  /* بصمة قسم قانونية: تحليل الصيغة الكاملة والمختصرة إلى
     {مستوى، طور، شعبة، رقم فوج} حتى تتطابق «أولى ثانوي جذع
     مشترك علوم وتكنولوجيا 3» مع «1 ج م ع ت 3» ونحوها. */
  function groupFingerprint(value) {
    var text = normalizeText(value);
    if (!text) return null;
    var tokens = text.split(' ').filter(Boolean);
    var nums = tokens.filter(function (t) { return /^\d+$/.test(t); }).map(Number);
    var levelWords = { 'اولي':1,'الاولي':1,'اول':1,'ثانيه':2,'الثانيه':2,'ثاني':2,'ثالثه':3,'الثالثه':3,'ثالث':3,'رابعه':4,'الرابعه':4,'رابع':4,'خامسه':5,'الخامسه':5,'سادسه':6,'السادسه':6 };
    var level = 0;
    for (var i=0;i<tokens.length;i++) if (levelWords[tokens[i]]) { level=levelWords[tokens[i]]; break; }
    var section = 0;
    if (level) section = nums.length ? nums[nums.length-1] : 0;
    else if (nums.length) { level=nums[0]; section=nums.length>1?nums[nums.length-1]:0; }
    var stage = '';
    if (/ثانوي/.test(text)) stage='ثانوي';
    else if (/متوسط/.test(text)) stage='متوسط';
    else if (/ابتدايي|ابتدائي/.test(text)) stage='ابتدائي';
    var branch='';
    var letters=tokens.filter(function(t){return t.length===1&&!/^\d$/.test(t);}).join(' ');
    if (/جذع|جدع/.test(text) || /(^| )ج م( |$)/.test(' '+letters+' ')) {
      stage=stage||'ثانوي';
      if (/علوم|تكنولوجيا|علمي/.test(text) || /(^| )ع( |$)/.test(' '+letters+' ')) branch='علوم';
      else if (/اداب|ادبي|فلسفه/.test(text) || /(^| )(ا|آ)( |$)/.test(' '+letters+' ')) branch='اداب';
    }
    if (!branch) {
      if (/علوم تجريبيه|تجريبي/.test(text) || letters==='ع ت') branch='علوم تجريبية';
      else if (/علوم طبيعيه/.test(text) || letters==='ع ط') branch='علوم طبيعية';
      else if (/تقني رياضي/.test(text) || letters==='ت ر') branch='تقني رياضي';
      else if (/تسيير|اقتصاد/.test(text) || letters==='ت ا') branch='تسيير واقتصاد';
      else if (/اداب.*فلسفه|فلسفه/.test(text) || letters==='ا ف' || letters==='آ ف') branch='اداب وفلسفة';
      else if (/لغات/.test(text) || letters==='ل ا' || letters==='ل أ') branch='لغات اجنبية';
      else if (/رياضيات/.test(text) || letters==='ر') branch='رياضيات';
      else if (/علوم/.test(text)) branch='علوم';
      else if (/اداب/.test(text)) branch='اداب';
    }
    if (!stage && letters==='م') stage='متوسط';
    if (!stage && letters==='ا') stage='ابتدائي';
    if (!stage && branch) stage='ثانوي';
    if (!level || !section || (!stage && !branch)) return null;
    return { level:level, stage:stage, branch:branch, section:section,
      key:[level,stage,branch,section].join('|') };
  }
  function reportFileName(options) {
    options=options||{};
    function clean(v){return String(v||'').replace(/[\\/:*?"<>|]+/g,' ').replace(/\s+/g,' ').trim();}
    var parts=['تقرير تحليل النتائج', options.allGroups?'الشامل':'قسم'];
    if (!options.allGroups && options.groupName) parts.push(clean(options.groupName));
    if (options.subject) parts.push(clean(options.subject));
    if (options.term) parts.push(clean(options.term));
    if (options.schoolYear) parts.push(clean(String(options.schoolYear).replace(/\//g,'-')));
    var d=options.date instanceof Date?options.date:new Date(options.date||Date.now());
    function pad(n){return ('0'+n).slice(-2);}
    parts.push(d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate())+'_'+pad(d.getHours())+pad(d.getMinutes())+pad(d.getSeconds()));
    return parts.filter(Boolean).join(' - ')+'.pdf';
  }

  function normalizeBirth(value) {
    var text = toLatinDigits(value).trim();
    var m = text.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = text.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    /* تاريخ Excel التسلسلي أو صيغة غير معروفة: لا نطابق به. */
    return '';
  }

  /* مفتاح اسم قوي: تطبيع عربي كامل (همزات، ة/ه، ي/ى، تشكيل) مع
     توحيد الأسماء المركبة (عبد الله = عبدالله، بن = ابن) وإسقاط «ال»
     التعريف، ثم ترتيب الكلمات حتى يتساوى «اللقب الاسم» و«الاسم اللقب». */
  function nameTokens(value) {
    var raw = normalizeText(value).split(' ').filter(Boolean);
    var merged = [];
    for (var i = 0; i < raw.length; i++) {
      var token = raw[i];
      if (token === 'عبد' && raw[i + 1] && raw[i + 1].indexOf('ال') === 0) {
        merged.push('عبد' + raw[i + 1]); i++;
      } else if (token === 'ابن' || token === 'بن') { /* بن/ابن لا تغيّر هوية الاسم */ }
      else merged.push(token);
    }
    return merged.map(function (token) {
      return token.length > 3 ? token.replace(/^ال/, '') : token;
    });
  }
  function normalizeNameKey(value) {
    return nameTokens(value).slice().sort().join(' ');
  }
  /* مفتاح مضغوط بلا مسافات: يطابق الأسماء المركبة الملصقة
     (نورالدين = نور الدين، بنعيسى = بن عيسى) بعد إسقاط بن/ابن. */
  function compactNameKey(value) {
    return nameTokens(value)
      .filter(function(t){return t!=='بن'&&t!=='ابن';})
      .map(function(t){return t.replace(/^(بن|ابن)(?=.{3,})/,'');})
      .join('').replace(/(نور|عبد|شمس|قمر|سيف|ضياء)ال/g,'$1');
  }
  function compactNameMatch(a, b) {
    var ka=compactNameKey(a), kb=compactNameKey(b);
    if (!ka||!kb) return false;
    if (ka===kb) return true;
    /* ترتيب معكوس (لقب/اسم) مع أسماء ملصقة: قارن بمجموعة الحروف */
    return ka.length===kb.length && ka.split('').sort().join('')===kb.split('').sort().join('');
  }
  function editDistance(a,b){
    if (Math.abs(a.length-b.length)>1) return 2;
    var prev=[],i,j;
    for(j=0;j<=b.length;j++)prev[j]=j;
    for(i=1;i<=a.length;i++){var cur=[i];
      for(j=1;j<=b.length;j++)cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));
      prev=cur;}
    return prev[b.length];
  }
  function fuzzyNameMatch(rowName, studentName){
    var a=nameTokens(rowName), b=nameTokens(studentName);
    if (a.length!==b.length||a.length<2) return false;
    var sa=a.slice().sort(), sb=b.slice().sort(), diffs=0;
    for(var i=0;i<sa.length;i++){ if(sa[i]===sb[i])continue;
      if(sa[i].length<4||sb[i].length<4||editDistance(sa[i],sb[i])>1)return false;
      diffs++; }
    return diffs===1;
  }
  function studentFullName(student) {
    if (!student) return '';
    if (student.name) return student.name;
    return [student.lastName, student.firstName].filter(Boolean).join(' ') ||
      [student.firstName, student.lastName].filter(Boolean).join(' ');
  }

  /* مطابقة تحدّث عند تطابق الأسماء كما طلب الأستاذ:
     رقم التعريف أولًا، ثم تطابق الاسم الكامل الوحيد (بأي ترتيب
     للاسم واللقب وبصياغات عربية مختلفة) داخل القسم أو خارجه
     يُعد مؤكدًا قابلًا للتحديث بعد موافقة الأستاذ على المعاينة.
     التكرار والتشابه الجزئي فقط يبقيان للمراجعة. */
  function matchStudent(row, students, groupsById) {
    students = students || [];
    if (row.duplicate) return { student: null, status: 'duplicate', confidence: 'duplicate', reason: 'سجل مكرر في الملف' };
    function normReg(v) { return toLatinDigits(v).replace(/[^0-9a-z]/gi, '').toLowerCase(); }
    if (row.regId) {
      var byReg = students.filter(function (s) { return normReg(s.regId) && normReg(s.regId) === normReg(row.regId); });
      if (byReg.length === 1) return { student: byReg[0], status: 'confirmed', confidence: 'confirmed', reason: 'رقم التعريف' };
      if (byReg.length > 1) {
        var regSameGroup=byReg.filter(function(s){return groupMatches(row.groupName,(s.groupName||(groupsById&&groupsById[s.groupId]?groupsById[s.groupId].name:'')),groupsById?groupsById[s.groupId]:null);});
        var regPool=regSameGroup.length?regSameGroup:byReg;
        if (regPool.length===1) return { student: regPool[0], status:'confirmed', confidence:'confirmed', reason:'رقم التعريف والقسم' };
        /* نسخ مكررة لنفس التلميذ: تُحدَّث كلها حتى لا تبقى نسخة قديمة. */
        return { student: regPool[0], alsoStudents: regPool.slice(1), candidates: regPool, status:'confirmed', confidence:'confirmed', reason:'رقم التعريف (سجلات مكررة تُحدَّث كلها)' };
      }
    }
    function groupNameOf(s) { return s.groupName || (groupsById && groupsById[s.groupId] ? groupsById[s.groupId].name : ''); }
    function groupOf(s) { return groupsById ? groupsById[s.groupId] : null; }
    function inSameGroup(s) {
      return groupMatches(row.groupName, groupNameOf(s), groupOf(s)) ||
        !!(row.groupCode && groupOf(s) && String(groupOf(s).code || '') === String(row.groupCode));
    }
    var rowKey = normalizeNameKey(row.name);
    if (!rowKey) return { student: null, status: 'unmatched', confidence: 'unmatched', reason: 'اسم فارغ في الملف' };
    var rowCompact = compactNameKey(row.name);
    var exact = students.filter(function (s) { return normalizeNameKey(studentFullName(s)) === rowKey || compactNameMatch(row.name, studentFullName(s)); });
    if (exact.length) {
      var sameGroupExact = exact.filter(inSameGroup);
      var pool = sameGroupExact.length ? sameGroupExact : exact;
      if (pool.length === 1) {
        var only = pool[0];
        if (row.birthDate && only.birthDate && normalizeBirth(row.birthDate) && normalizeBirth(only.birthDate) &&
            normalizeBirth(row.birthDate) !== normalizeBirth(only.birthDate)) {
          return { student: only, status: 'ambiguous', confidence: 'ambiguous', reason: 'الاسم متطابق لكن تاريخ الميلاد مختلف' };
        }
        return { student: only, status: 'confirmed', confidence: 'confirmed',
          reason: sameGroupExact.length ? 'تطابق الاسم الكامل في القسم' : 'تطابق الاسم الكامل' };
      }
      if (sameGroupExact.length>1 && pool.length===sameGroupExact.length) {
        return { student: pool[0], alsoStudents: pool.slice(1), candidates: pool, status:'confirmed', confidence:'confirmed', reason:'تطابق الاسم الكامل في القسم (سجلات مكررة تُحدَّث كلها)' };
      }
      var byBirth = pool.filter(function (s) {
        return row.birthDate && s.birthDate && normalizeBirth(row.birthDate) &&
          normalizeBirth(row.birthDate) === normalizeBirth(s.birthDate);
      });
      if (byBirth.length === 1) return { student: byBirth[0], status: 'confirmed', confidence: 'confirmed', reason: 'تطابق الاسم وتاريخ الميلاد' };
      return { student: pool[0], candidates: pool, status: 'ambiguous', confidence: 'ambiguous', reason: 'أكثر من تلميذ بنفس الاسم الكامل' };
    }
    /* تشابه جزئي: كل كلمات اسم الملف موجودة في اسم التطبيق أو العكس. */
    var rowTokens = nameTokens(row.name);
    var partial = students.filter(function (s) {
      var tokens = nameTokens(studentFullName(s));
      if (!tokens.length || !rowTokens.length) return false;
      var rowInStudent = rowTokens.every(function (t) { return tokens.indexOf(t) >= 0; });
      var studentInRow = tokens.every(function (t) { return rowTokens.indexOf(t) >= 0; });
      return rowInStudent || studentInRow;
    });
    if (partial.length) {
      var partialSameGroup = partial.filter(inSameGroup);
      if (partialSameGroup.length===1 && rowTokens.length>=2) {
        return { student: partialSameGroup[0], status:'confirmed', confidence:'confirmed', reason:'تطابق الاسم المختصر الوحيد في القسم' };
      }
      var candidates = partialSameGroup.length ? partialSameGroup : partial;
      return { student: candidates[0], candidates: candidates, status: 'ambiguous', confidence: 'ambiguous', reason: 'اسم متشابه يحتاج مراجعة ('+candidates.length+' مرشح)' };
    }
    var fuzzy = students.filter(function(s){return fuzzyNameMatch(row.name, studentFullName(s));});
    if (fuzzy.length) {
      var fuzzySameGroup=fuzzy.filter(inSameGroup);
      var fc=fuzzySameGroup.length?fuzzySameGroup:fuzzy;
      return { student: fc[0], candidates: fc, status:'ambiguous', confidence:'ambiguous', reason:'اسم قريب جدًا (اختلاف حرف) يحتاج تأكيدك' };
    }
    return { student: null, status: 'unmatched', confidence: 'unmatched', reason: 'غير موجود في التطبيق: لا تطابق اسم ولا رقم تعريف' };
  }

  /* خطة تحديث واعية بالمادة (الجولة ج): options.subjectKey مادة
     الهدف، وoptions.currentMarks(student) علاماتها الحالية،
     وoptions.defaultKey المادة الافتراضية (مرآتها الحقول القديمة)،
     وoptions.subjectName/fileSubject للعرض. بلا خيارات يبقى السلوك
     القديم على الحقول القديمة. لا كتابة صامتة لمادة مجهولة: حسم
     مادة الملف مسؤولية المعاينة قبل استدعاء الخطة. */
  function planUpdate(rows, students, groups, options) {
    options = options || {};
    var groupsById = {};
    (groups || []).forEach(function (g) { groupsById[g.id] = g; });
    var pending = [], ambiguous = [], unmatched = [], duplicates = [], invalid = [];
    var matchedStudentIds = {}, unchanged = 0, skippedEmpty = 0, invalidValues = 0, confirmedMatched = 0, unchangedStudents = 0;
    (rows || []).forEach(function (row) {
      var match = matchStudent(row, students || [], groupsById);
      if (match.status === 'duplicate') { duplicates.push({ row: row, reason: match.reason }); return; }
      if (!match.student) { unmatched.push({ row: row, reason: match.reason }); return; }
      matchedStudentIds[match.student.id] = true;
      var currentMarks = options.currentMarks ? (options.currentMarks(match.student) || {}) : null;
      var changes = [], rowInvalid = [], rowEmpty = [];
      /* مكونات المادة الهدف فقط: الشفهي الفارغ في مادة تطبيقية
         ليس خانة متخطاة، ولا يُكتب مكون لا تملكه المادة. */
      var activeFields = GRADE_FIELDS.filter(function (g) {
        if (options.components) return options.components.indexOf(g.key) >= 0;
        if (g.key !== 'oral') return true;
        return (rows || []).some(function (r) {
          return (r.statuses && (r.statuses.oral === 'ok' || r.statuses.oral === 'invalid')) ||
            (r.componentColumns && r.componentColumns.oral !== null && r.componentColumns.oral !== undefined) ||
            (r.oral !== null && r.oral !== undefined);
        });
      });
      activeFields.forEach(function (g) {
        var status = row.statuses && row.statuses[g.key] !== undefined ? row.statuses[g.key]
          : (row[g.key] === null || row[g.key] === undefined ? 'empty' : 'ok');
        if (status === 'empty') { skippedEmpty++; rowEmpty.push(g.key); return; }
        if (status === 'invalid' || row[g.key] === null || row[g.key] === undefined) { invalidValues++; rowInvalid.push(g.key); return; }
        var current = gradeValue(currentMarks ? currentMarks[g.key] : match.student[g.field]);
        if (current === null || Math.abs(current - row[g.key]) > 0.001) {
          changes.push({ key: g.key, component: g.key, field: g.field, label: g.label, oldValue: current, newValue: row[g.key], selected: match.status === 'confirmed', subjectKey: options.subjectKey || '', subjectName: options.subjectName || row.subject || '' });
        } else unchanged++;
      });
      if (match.status==='confirmed') { confirmedMatched++; if(!changes.length) unchangedStudents++; }
      var item = { row: row, student: match.student, alsoStudents: match.alsoStudents||[], candidates: match.candidates||[], status: match.status, confidence: match.confidence, reason: match.reason, changes: changes, invalidFields: rowInvalid, emptyFields: rowEmpty, subjectKey: options.subjectKey || '', subjectName: options.subjectName || row.subject || '', fileSubject: options.fileSubject || row.subject || '' };
      if (rowInvalid.length) invalid.push(item);
      if (match.status === 'ambiguous') ambiguous.push(item);
      else if (changes.length) pending.push(item);
    });
    var selectedGroupNames = unique((rows || []).map(function (r) { return r.groupName; }));
    var notInFile = (students || []).filter(function (s) {
      if (matchedStudentIds[s.id]) return false;
      var groupName = s.groupName || (groupsById[s.groupId] ? groupsById[s.groupId].name : '');
      return selectedGroupNames.some(function (name) { return groupMatches(name, groupName, groupsById[s.groupId]); });
    });
    return {
      pending: pending, ambiguous: ambiguous, unmatched: unmatched, duplicates: duplicates, invalid: invalid,
      notInFile: notInFile,
      summary: {
        total: (rows || []).length,
        confirmedStudents: confirmedMatched, unchangedStudents: unchangedStudents,
        confirmedChanges: pending.reduce(function (n, x) { return n + x.changes.length; }, 0),
        ambiguous: ambiguous.length, unmatched: unmatched.length, duplicates: duplicates.length,
        invalidValues: invalidValues, skippedEmpty: skippedEmpty, unchanged: unchanged, notInFile: notInFile.length
      }
    };
  }

  /* تجميع تغييرات كل تلميذ في كتابة واحدة حتى لا يمحو حقلٌ ما قبله. */
  function groupSelectedChanges(items) {
    var byStudent = {};
    (items || []).forEach(function (item) {
      var selected = (item.changes || []).filter(function (c) { return c.selected; });
      if (!selected.length) return;
      [item.student].concat(item.alsoStudents||[]).forEach(function(st){
        var subjectKey = item.subjectKey || (selected[0] && selected[0].subjectKey) || '';
        var id = String(st.id) + '|' + subjectKey;
        if (!byStudent[id]) byStudent[id] = { student: st, row: item.row, changes: [], subjectKey: subjectKey, subjectName: item.subjectName || '' };
        selected.forEach(function (change) {
          if (!byStudent[id].changes.some(function (c) { return c.field === change.field; })) {
            byStudent[id].changes.push(change);
          }
        });
      });
    });
    return Object.keys(byStudent).map(function (id) { return byStudent[id]; });
  }

  /* كتابة تغييرات مادة واحدة في marks[subjectKey]، ومزامنة الحقول
     القديمة للمادة الافتراضية فقط (options.defaultKey). previous
     يحمل المادة والمكون حتى يكون التراجع لكل مادة على حدة. */
  function writeMark(student, change, value, defaultKey) {
    var next = Object.assign({}, student);
    var subjectKey = change.subjectKey || '';
    if (subjectKey) {
      next.marks = Object.assign({}, next.marks || {});
      var marks = Object.assign({ continuous: null, practical: null, oral: null, test: null, exam: null }, next.marks[subjectKey] || {});
      marks[change.component || change.key] = value;
      next.marks[subjectKey] = marks;
      if (defaultKey && subjectKey === defaultKey) next[change.field] = value;
    } else {
      next[change.field] = value;
    }
    return next;
  }

  function applyGroupedChanges(students, grouped, options) {
    options = options || {};
    var previous = [], updatedIds = [], byId = {};
    (students || []).forEach(function (student) { byId[student.id] = student; });
    (grouped || []).forEach(function (group) {
      var student = byId[group.student.id] || group.student;
      group.changes.forEach(function (change) {
        student = writeMark(student, change, change.newValue, options.defaultKey);
        previous.push({ studentId: group.student.id, field: change.field, component: change.component || change.key, subjectKey: change.subjectKey || group.subjectKey || '', subjectName: change.subjectName || group.subjectName || '', value: change.oldValue });
      });
      byId[group.student.id] = student;
      if (updatedIds.indexOf(group.student.id) === -1) updatedIds.push(group.student.id);
    });
    var updated = (students || []).map(function (student) { return byId[student.id] || student; });
    return { students: updated, previous: previous, updatedIds: updatedIds };
  }

  function restorePrevious(students, previous, options) {
    options = options || {};
    var byId = {};
    (students || []).forEach(function (student) { byId[student.id] = student; });
    (previous || []).forEach(function (item) {
      var student = byId[item.studentId];
      if (!student) return;
      byId[item.studentId] = writeMark(student, item, item.value, options.defaultKey);
    });
    return (students || []).map(function (student) { return byId[student.id] || student; });
  }

  /* المكون العملي 02 واحد في التنقيط: أعمال تطبيقية أو تعبير شفوي.
     اختيار الأستاذ له في الإعدادات يعني أن غياب العلامة يُسجَّل 0
     محفوظة فعليًا حتى يغيّرها، لا خانة فارغة. هذا مستقل تمامًا عن
     استيراد الرقمنة: الخلية الفارغة في الملف تبقى «فارغة» في
     parseGradeCell وplanUpdate ولا تتحول صفرًا أثناء المطابقة. */
  function practicalComponentEnabled(subjectSettings) {
    return Boolean(subjectSettings && (subjectSettings.hasPractical || subjectSettings.hasOral));
  }

  function withEnabledPracticalZero(student, subjectSettings) {
    if (!student || !practicalComponentEnabled(subjectSettings)) return student;
    var current = student.practicalScore;
    if (current !== null && current !== undefined && current !== '') return student;
    return Object.assign({}, student, { practicalScore: 0 });
  }

  function applyEnabledPracticalZero(students, subjectSettings) {
    var changedIds = [];
    var updated = (students || []).map(function (student) {
      var next = withEnabledPracticalZero(student, subjectSettings);
      if (next !== student) changedIds.push(student.id);
      return next;
    });
    return { students: updated, changedIds: changedIds };
  }

  var api = {
    GRADE_FIELDS: GRADE_FIELDS, normalizeText: normalizeText, toLatinDigits: toLatinDigits,
    parseGradeCell: parseGradeCell, gradeValue: gradeValue, mapHeaderRow: mapHeaderRow,
    detectHeader: detectHeader, extractSheetMeta: extractSheetMeta, parseSheet: parseSheet,
    parseWorkbookMatrices: parseWorkbookMatrices,
    middleClassNameFromCode: middleClassNameFromCode, rowAverage: rowAverage,
    analyzeRows: analyzeRows, analyzeByGroup: analyzeByGroup, groupMatches: groupMatches,
    matchStudent: matchStudent, normalizeNameKey: normalizeNameKey, compactNameKey: compactNameKey, groupKey: groupKey, groupFingerprint: groupFingerprint, reportFileName: reportFileName, planUpdate: planUpdate, groupSelectedChanges: groupSelectedChanges,
    applyGroupedChanges: applyGroupedChanges, restorePrevious: restorePrevious,
    practicalComponentEnabled: practicalComponentEnabled,
    withEnabledPracticalZero: withEnabledPracticalZero,
    applyEnabledPracticalZero: applyEnabledPracticalZero
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantStatistics = api;
})(typeof window !== 'undefined' ? window : globalThis);
