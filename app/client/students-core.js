/* رفيق الأستاذ — الجولة ب «التلاميذ»: بحث في كل الأقسام، استيراد
   بمسودة مراجعة ومطابقة عبر الأقسام، بطاقة تلميذ. دوال نقية. */
(function (global) {
  'use strict';
  function cleanText(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  /* تطبيع عربي للبحث والمطابقة: همزات، ة/ه، ي/ى، تشكيل، أرقام عربية. */
  function normalizeSearchText(value) {
    return cleanText(value)
      .replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[ً-ٰٟـ]/g, '')
      .toLowerCase();
  }
  /* مفتاح مطابقة الاسم الكامل: تطبيع البحث ثم إلغاء كل الفراغات
     وعلامات الترقيم، فتتطابق «عبدالرحمان» و«عبد الرحمان».
     للمقارنة فقط؛ الاسم المخزن لا يتغير أبدًا. */
  function normalizeNameKey(value) {
    return normalizeSearchText(value).replace(/[\s\u00a0._'\-،,;:\/\\()]+/g, '');
  }
  function sortStudents(students) {
    return (students || []).slice().sort(function (a, b) {
      return cleanText(a && a.name).localeCompare(cleanText(b && b.name), 'ar') ||
        cleanText(a && a.regId).localeCompare(cleanText(b && b.regId));
    });
  }
  /* بحث في جميع التلاميذ: كل كلمات الاستعلام يجب أن توجد في الاسم
     أو رقم التسجيل (بأي ترتيب)، مع التطبيع العربي. */
  function searchAllStudents(students, query) {
    var q = normalizeSearchText(query);
    var list = sortStudents(students);
    if (!q) return list;
    var words = q.split(' ').filter(Boolean);
    return list.filter(function (s) {
      var hay = normalizeSearchText(s && s.name) + ' ' + normalizeSearchText(s && s.regId);
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
  }
  var MERGE_FIELDS = ['name', 'gender', 'birthDate', 'regId', 'guardianName', 'guardianPhone'];
  /* دمج صف مستورد فوق تلميذ موجود: الحقل الفارغ لا يكتب فوق
     الموجود أبدًا، والقسم الجديد ينقل التلميذ (نقل لا تكرار). */
  function mergeImportedStudent(existing, row) {
    var merged = Object.assign({}, existing);
    MERGE_FIELDS.forEach(function (field) {
      var value = cleanText(row && row[field]);
      if (value) merged[field] = value;
    });
    if (row && row.groupId !== undefined && row.groupId !== null && row.groupId !== '') {
      merged.groupId = row.groupId;
    }
    return merged;
  }
  /* كلمات الاسم مطبّعة كلمة كلمة (للمقارنة فقط). */
  function nameTokens(value) {
    return normalizeSearchText(value).split(/[\s\u00a0._'\-،,;:\/\\()]+/).filter(Boolean);
  }
  /* تكرار قريب: اسم مسجل باسم واحد واسم في الملف ثنائي، فكلمات
     الأقصر محتواة كلها في كلمات الأطول مع تطابق أول كلمة أو آخرها
     (اللقب)، والأقصر كلمتان على الأقل حتى لا يُقترح كل تشابه.
     أخوان بلقب واحد واسمين مختلفين لا يحققان الاحتواء فلا يُقترحان.
     لا يُدمج تلقائيًا أبدًا؛ القرار للمستخدم دائمًا. */
  function isNearDuplicateName(a, b) {
    var ta = nameTokens(a), tb = nameTokens(b);
    if (ta.length === tb.length) return false;
    var short = ta.length < tb.length ? ta : tb;
    var long = ta.length < tb.length ? tb : ta;
    if (short.length < 2) return false;
    var pool = long.slice();
    var contained = short.every(function (word) {
      var at = pool.indexOf(word);
      if (at < 0) return false;
      pool.splice(at, 1);
      return true;
    });
    if (!contained) return false;
    return short[0] === long[0] || short[short.length - 1] === long[long.length - 1];
  }
  /* الاسم الأكمل بين اسمين (الأكثر كلمات) ليبقى بعد الدمج/التحديث. */
  function fullerName(a, b) {
    return nameTokens(b).length > nameTokens(a).length ? cleanText(b) : cleanText(a);
  }
  function fieldsConflict(a, b) {
    var pairs = [['regId', 'regId'], ['birthDate', 'birthDate'], ['gender', 'gender']];
    return pairs.some(function (pair) {
      var x = normalizeSearchText(a && a[pair[0]]);
      var y = normalizeSearchText(b && b[pair[1]]);
      return x && y && x !== y;
    });
  }
  /* مرشحو التكرار لصف مستورد: برقم التسجيل عبر الأقسام، وبالاسم
     المطبّع كاملًا داخل القسم المقصود. */
  function importCandidates(row, existingStudents) {
    var existing = existingStudents || [];
    var reg = cleanText(row && row.regId);
    var byReg = reg ? existing.filter(function (s) { return cleanText(s.regId) === reg; }) : [];
    var key = normalizeNameKey(row && row.name);
    var byName = key ? existing.filter(function (s) {
      return String(s.groupId) === String(row && row.groupId) && normalizeNameKey(s.name) === key;
    }) : [];
    var byNear = (!byReg.length && !byName.length) ? existing.filter(function (s) {
      return String(s.groupId) === String(row && row.groupId) && isNearDuplicateName(s.name, row && row.name);
    }) : [];
    return { byReg: byReg, byName: byName, byNear: byNear };
  }
  /* خطة استيراد: مطابقة برقم التسجيل عبر كل الأقسام أولًا، ثم
     بالاسم المطبّع كاملًا داخل القسم المقصود. التكرار داخل الملف
     نفسه يُدمج في صف واحد. الحالة المشكوك فيها (أكثر من مرشح، أو
     تطابق اسم مع اختلاف ميلاد/رقم/جنس) لا تُضاف صامتًا: تعود
     ambiguous حتى يختار المستخدم duplicateDecision. */
  function planStudentImport(rows, existingStudents) {
    var existing = existingStudents || [];
    var deduped = [], seenRows = {};
    (rows || []).forEach(function (row) {
      var reg = cleanText(row && row.regId);
      var key = reg ? 'reg:' + reg : 'name:' + String(row && row.groupId) + '|' + normalizeNameKey(row && row.name);
      var prev = seenRows[key];
      if (prev && !fieldsConflict(prev.row, row)) {
        prev.row = mergeImportedStudent(prev.row, row);
        prev.duplicatesInFile++;
        return;
      }
      var item = { row: Object.assign({}, row), duplicatesInFile: 0 };
      if (!prev) seenRows[key] = item;
      deduped.push(item);
    });
    var claimed = {};
    return deduped.map(function (entry) {
      var row = entry.row;
      var found = importCandidates(row, existing);
      var candidates = found.byReg.length ? found.byReg : (found.byName.length ? found.byName : found.byNear);
      var matchedBy = found.byReg.length ? 'regId' : (found.byName.length ? 'name' : (found.byNear.length ? 'near-name' : ''));
      var unclaimed = candidates.filter(function (s) { return !claimed[String(s.id)]; });
      var ambiguous = false, reason = '';
      if (matchedBy === 'near-name') { ambiguous = true; reason = 'near-duplicate'; }
      else if (candidates.length > 1) { ambiguous = true; reason = 'multiple'; }
      else if (candidates.length === 1 && !unclaimed.length) { ambiguous = true; reason = 'already-claimed'; }
      else if (candidates.length === 1 && fieldsConflict(candidates[0], row)) { ambiguous = true; reason = 'conflicting-data'; }
      var decision = cleanText(row && row.duplicateDecision);
      var match = null;
      if (ambiguous && decision === 'add') {
        return { row: row, action: 'add', existingId: null, matchedBy: '', moved: false, merged: null,
          ambiguous: true, reason: reason, candidates: candidates, duplicatesInFile: entry.duplicatesInFile };
      }
      if (ambiguous && decision !== 'update') {
        return { row: row, action: 'ambiguous', existingId: null, matchedBy: matchedBy, moved: false, merged: null,
          ambiguous: true, reason: reason, candidates: candidates, duplicatesInFile: entry.duplicatesInFile };
      }
      if (candidates.length) {
        match = candidates.find(function (s) { return String(s.id) === String(row.duplicateCandidateId); }) || unclaimed[0] || candidates[0];
      }
      if (match) claimed[String(match.id)] = true;
      var moved = !!(match && String(match.groupId) !== String(row && row.groupId));
      var merged = match ? mergeImportedStudent(match, row) : null;
      /* عند تحديث تكرار قريب يبقى الاسم الأكمل (الثنائي) أيًا كان مصدره. */
      if (merged && matchedBy === 'near-name') merged.name = fullerName(match.name, row && row.name);
      return {
        row: row,
        action: match ? 'update' : 'add',
        existingId: match ? match.id : null,
        matchedBy: match ? matchedBy : '',
        moved: moved,
        merged: merged,
        ambiguous: ambiguous,
        reason: reason,
        candidates: candidates,
        duplicatesInFile: entry.duplicatesInFile
      };
    });
  }
  function importPlanSummary(plan) {
    var summary = { total: (plan || []).length, added: 0, updated: 0, moved: 0, ambiguous: 0, duplicatesInFile: 0 };
    (plan || []).forEach(function (item) {
      if (item.action === 'add') summary.added++;
      else if (item.action === 'ambiguous') summary.ambiguous++;
      else summary.updated++;
      if (item.moved) summary.moved++;
      summary.duplicatesInFile += item.duplicatesInFile || 0;
    });
    return summary;
  }
  /* بيانات بطاقة التلميذ من السجلات القائمة دون لمس منطق التتبع. */
  function studentCardStats(student, behaviorLogs, studentNotes, activeMarks, subjectScope) {
    var id = String(student && student.id);
    var logs = (behaviorLogs || []).filter(function (x) { return String(x.studentId) === id; });
    var notes = (studentNotes || []).filter(function (x) { return String(x.studentId) === id; })
      .slice().sort(function (a, b) {
        return String(b.dateTime || b.createdAt || '').localeCompare(String(a.dateTime || a.createdAt || ''));
      });
    /* الغياب لليوم كله (شأن المراقب) فيُعدّ من كل المواد؛ التأخر
       والمشاركة لمادة البطاقة النشطة وحدها، والقديم بلا وسم
       للمادة الافتراضية. */
    function inSubject(x) {
      if (!subjectScope || !subjectScope.subjectKey) return true;
      return ((x && x.subjectKey) || subjectScope.defaultKey || '') === subjectScope.subjectKey;
    }
    function countType(types, wholeDay) {
      return logs.filter(function (x) {
        return types.indexOf(String(x.type || '')) >= 0 && (wholeDay || inSubject(x));
      }).length;
    }
    return {
      absences: new Set(logs.filter(function (x) { return !x.justified && ['absence', 'absent', 'غياب', 'escape', 'هروب'].indexOf(String(x.type || '')) >= 0; }).map(function (x) { return String(x.dateISO || ''); })).size,
      lates: countType(['late', 'تأخر']),
      participations: countType(['participation', 'مشاركة']),
      logsCount: logs.length,
      notes: notes,
      pinnedNote: notes.find(function (n) { return n.pinned; }) || null,
      marks: ['continuousScore', 'practicalScore', 'oralScore', 'testScore', 'examScore'].map(function (field) {
        var v = activeMarks && field in activeMarks ? activeMarks[field] : (student ? student[field] : null);
        return { field: field, value: (v === null || v === undefined || v === '') ? null : v };
      })
    };
  }
  /* تخطيط قائمة التلاميذ PDF بقواعد دفتر التنقيط (رسم jsPDF مباشر
     بالمليمتر لا HTML): هامش 4مم، عرض جدول 202مم يملأ الورقة،
     عنوان 13مم ورأس جدول 8مم وتذييل 7مم، والصفوف تملأ الباقي
     (261مم) طولًا. النص يتوسط الخانة بـ baseline middle عند
     y+rowHeight/2 كما في دفتر التنقيط، فلا إزاحة لأسفل ولا قصّ
     نزلات. حد القراءة: صف لا يقل عن 5.2مم (أوسع من صف دفتر
     التنقيط 4.35مم) فيدخل حتى 50 تلميذًا ورقة واحدة، وما زاد
     يوزَّع بالتساوي على أوراق ممتلئة. */
  function studentListPdfLayout(count) {
    var total = Math.max(0, Math.floor(Number(count) || 0));
    var margin = 4, pageWidth = 210, pageHeight = 297;
    var titleHeight = 13, headerHeight = 8, footerHeight = 7;
    var rowsArea = pageHeight - margin * 2 - titleHeight - headerHeight - footerHeight;
    var minRow = 5.2, maxRow = 9;
    var maxPerPage = Math.floor(rowsArea / minRow);
    var pages = Math.max(1, Math.ceil(total / maxPerPage));
    var perPage = total ? Math.ceil(total / pages) : 0;
    var rowHeight = perPage ? Math.max(minRow, Math.min(maxRow, Math.floor(rowsArea / perPage * 100) / 100)) : maxRow;
    return {
      total: total, pages: pages, perPage: perPage, maxPerPage: maxPerPage,
      margin: margin, pageWidth: pageWidth, pageHeight: pageHeight,
      tableWidth: pageWidth - margin * 2,
      titleHeight: titleHeight, headerHeight: headerHeight, footerHeight: footerHeight,
      rowsArea: rowsArea, rowHeight: rowHeight,
      fontSize: Math.round(Math.min(10, Math.max(7.6, rowHeight * 1.5)) * 10) / 10
    };
  }

  /* --- استيراد Excel/رقمنة (إصلاح 1.6.93) ---
     وثيقة حجز النقاط: أسطر مؤسسة (فيها كلمة «اسم») ثم سطر أكواد
     matricule/nom/prenom ثم ترويسة عربية. اختيار أول سطر فيه «اسم»
     كان يلتقط سطر المؤسسة فيصبح رقم التعريف اسمًا واسم الورقة
     المرمّز قسمًا. الآن تُسجَّل الترويسة بنقاط ولا تُقبل إلا بلقب+اسم
     أو اسم كامل في خلايا منفصلة، والاسم الرقمي وحده يُرفض دائمًا. */
  function decodeClassCode(code) {
    var match = cleanText(code).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); })
      .match(/^([123])([1-5])0+(\d+)$/);
    if (!match || cleanText(code).length < 6) return '';
    var stage = { '1': 'ابتدائي', '2': 'متوسط', '3': 'ثانوي' }[match[1]];
    return match[2] + ' ' + stage + ' ' + Number(match[3]);
  }
  function isNumericOnlyName(value) {
    return /^[\d\s]+$/.test(cleanText(value).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); }));
  }
  var STUDENT_HEADER_FIELDS = [
    ['regId', ['رقم التعريف', 'رقم تعريف التلميذ', 'رقم التسجيل', 'matricule', 'identifiant', 'registration', 'student id']],
    ['lastName', ['اللقب', 'nom', 'last name', 'surname']],
    ['firstName', ['الاسم', 'prenom', 'prénom', 'first name']],
    ['fullName', ['الاسم الكامل', 'اسم التلميذ', 'اللقب والاسم', 'الاسم واللقب', 'student name', 'full name']],
    ['gender', ['الجنس', 'gender', 'sexe']],
    ['birthDate', ['تاريخ الميلاد', 'date_n', 'date naissance', 'birth date', 'birthdate']],
    ['group', ['الفوج التربوي', 'الفوج', 'القسم', 'الشعبة', 'group', 'class']],
    ['guardianName', ['الولي', 'guardian', 'parent']],
    ['guardianPhone', ['هاتف الولي', 'هاتف', 'phone', 'telephone', 'téléphone']]
  ];
  function mapStudentHeaderRow(row) {
    var mapping = {};
    (row || []).forEach(function (cell, index) {
      var text = normalizeSearchText(cell);
      if (!text) return;
      for (var i = 0; i < STUDENT_HEADER_FIELDS.length; i++) {
        var field = STUDENT_HEADER_FIELDS[i][0];
        if (mapping[field] !== undefined) continue;
        var hit = STUDENT_HEADER_FIELDS[i][1].some(function (syn) {
          var n = normalizeSearchText(syn);
          return text === n || (field === 'fullName' && text.indexOf(n) >= 0) ||
            (field !== 'firstName' && field !== 'lastName' && text.indexOf(n) >= 0);
        });
        if (hit) { mapping[field] = index; break; }
      }
    });
    return mapping;
  }
  function studentHeaderScore(mapping, row) {
    var nonEmpty = (row || []).filter(function (c) { return cleanText(c); }).length;
    if (nonEmpty < 2) return -1;
    var hasName = mapping.fullName !== undefined ||
      (mapping.lastName !== undefined && mapping.firstName !== undefined);
    if (!hasName) return -1;
    return (mapping.lastName !== undefined ? 3 : 0) + (mapping.firstName !== undefined ? 3 : 0) +
      (mapping.fullName !== undefined ? 3 : 0) + (mapping.regId !== undefined ? 2 : 0) +
      (mapping.birthDate !== undefined ? 1 : 0) + (mapping.gender !== undefined ? 1 : 0) +
      (mapping.group !== undefined ? 1 : 0);
  }
  function descriptiveGroupName(matrix, headerIndex) {
    for (var i = 0; i < headerIndex; i++) {
      var line = (matrix[i] || []).map(cleanText).filter(Boolean).join(' ');
      var m = line.match(/(?:الفوج التربوي|الفوج|القسم)\s*[:：]\s*(.+?)(?=\s*مادة\s*[:：]|$)/);
      if (m && cleanText(m[1])) return cleanText(m[1]);
    }
    return '';
  }
  function formatBirthDate(value) {
    if (value instanceof Date && !isNaN(value)) return value.toISOString().slice(0, 10);
    return cleanText(value);
  }
  /* sheets: [{name, matrix}] -> {groups,totalCount} بمسودة مراجعة.
     اسم القسم: عمود قسم مقروء، وإلا سطر الفوج التربوي، وإلا فك
     رمز الورقة لأي طور (2100001 ← 1 متوسط 1). */
  function parseStudentWorkbookMatrices(sheets) {
    var draftGroups = new Map();
    var allText = (sheets || []).map(function (sh) {
      return ((sh && sh.matrix) || []).slice(0, 12).map(function (row) {
        return (row || []).map(cleanText).join(' ');
      }).join(' ');
    }).join(' ');
    var fileType = /وثيقة حجز النقاط|حجز النقاط/.test(allText) ? 'grades'
      : (/أفواجي|قائمة التلاميذ|قوائم التلاميذ|الفوج التربوي/.test(allText) ? 'afwaji' : 'excel');
    (sheets || []).forEach(function (sheet) {
      var matrix = (sheet && sheet.matrix) || [];
      var best = null;
      for (var i = 0; i < Math.min(matrix.length, 30); i++) {
        var mapping = mapStudentHeaderRow(matrix[i]);
        var score = studentHeaderScore(mapping, matrix[i]);
        if (score >= 0 && (!best || score > best.score)) best = { index: i, mapping: mapping, score: score };
      }
      if (!best) return;
      var map = best.mapping;
      var decodedSheet = decodeClassCode(sheet.name);
      var sheetGroup = (/^[12]/.test(cleanText(sheet.name)) && decodedSheet) ? decodedSheet :
        (descriptiveGroupName(matrix, best.index) || decodedSheet ||
        cleanText(sheet.name) || 'قسم غير محدد');
      for (var r = best.index + 1; r < matrix.length; r++) {
        var row = matrix[r] || [];
        var cell = function (field) { return map[field] === undefined ? '' : row[map[field]]; };
        var last = cleanText(cell('lastName')), first = cleanText(cell('firstName'));
        var name = cleanText(cell('fullName')) || [last, first].filter(Boolean).join(' ');
        if (!name || isNumericOnlyName(name)) continue;
        if (studentHeaderScore(mapStudentHeaderRow(row), row) >= 5) continue;
        var groupValue = cleanText(cell('group'));
        var sourceName = (groupValue && (decodeClassCode(groupValue) || groupValue)) || sheetGroup;
        var key = sourceName.replace(/\s+/g, ' ').toLowerCase();
        if (!draftGroups.has(key)) {
          draftGroups.set(key, { key: 'group-' + draftGroups.size, sourceName: sourceName, confidence: 1, students: [] });
        }
        draftGroups.get(key).students.push({
          name: name,
          gender: cleanText(cell('gender')),
          birthDate: formatBirthDate(cell('birthDate')),
          regId: cleanText(cell('regId')).replace(/\.0$/, ''),
          guardianName: cleanText(cell('guardianName')),
          guardianPhone: cleanText(cell('guardianPhone'))
        });
      }
    });
    var groups = Array.from(draftGroups.values()).filter(function (g) { return g.students.length; });
    return { groups: groups, totalCount: groups.reduce(function (sum, g) { return sum + g.students.length; }, 0), fileType: fileType };
  }
  /* تنظيف استيراد رقمي خاطئ سابق: أقسام اسمها رمز رقمي وتلاميذ
     اسمهم رقم طويل وحده. لا يُحذف إلا هؤلاء وبقرار المستخدم. */
  function numericImportCleanup(students, groups) {
    var badGroups = (groups || []).filter(function (g) { return decodeClassCode(g && g.name); });
    var badIds = {};
    badGroups.forEach(function (g) { badIds[String(g.id)] = true; });
    var badStudents = (students || []).filter(function (s) {
      return badIds[String(s && s.groupId)] && isNumericOnlyName(s && s.name);
    });
    return {
      groups: badGroups.map(function (g) {
        return { id: g.id, name: cleanText(g.name), decoded: decodeClassCode(g.name),
          count: badStudents.filter(function (s) { return String(s.groupId) === String(g.id); }).length };
      }),
      groupIds: badGroups.map(function (g) { return g.id; }),
      studentIds: badStudents.map(function (s) { return s.id; }),
      studentCount: badStudents.length
    };
  }
  global.TeacherAssistantStudents = {
    normalizeSearchText: normalizeSearchText,
    normalizeNameKey: normalizeNameKey,
    nameTokens: nameTokens,
    isNearDuplicateName: isNearDuplicateName,
    fullerName: fullerName,
    studentListPdfLayout: studentListPdfLayout,
    importCandidates: importCandidates,
    sortStudents: sortStudents,
    searchAllStudents: searchAllStudents,
    mergeImportedStudent: mergeImportedStudent,
    planStudentImport: planStudentImport,
    importPlanSummary: importPlanSummary,
    studentCardStats: studentCardStats,
    decodeClassCode: decodeClassCode,
    isNumericOnlyName: isNumericOnlyName,
    parseStudentWorkbookMatrices: parseStudentWorkbookMatrices,
    numericImportCleanup: numericImportCleanup
  };
})(typeof window !== 'undefined' ? window : globalThis);
