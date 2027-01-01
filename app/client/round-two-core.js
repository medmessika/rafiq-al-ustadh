/* رفيق الأستاذ — منطق الجزء الثاني النقي القابل للاختبار:
   تذكير النسخ الاحتياطي، قائمة العلامات الناقصة، مقارنة نتائج
   الفصول من أرشيف الفصول.
   لا يغيّر أي علامة ولا حسابات الإحصاءات الحالية. */
(function (global) {
  'use strict';

  var DAY_MS = 24 * 60 * 60 * 1000;
  var COMPONENTS = [
    { key: 'continuous', field: 'continuousScore', label: 'التقويم المستمر' },
    { key: 'practical', field: 'practicalScore', label: 'الأعمال التطبيقية' },
    { key: 'oral', field: 'oralScore', label: 'التعبير الشفوي' },
    { key: 'test', field: 'testScore', label: 'الفروض' },
    { key: 'exam', field: 'examScore', label: 'الاختبار' }
  ];
  var TERMS = ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'];

  function isMissing(value) {
    return value === null || value === undefined || value === '' ||
      !Number.isFinite(Number(value));
  }

  /* التطبيقي والشفهي مكونان مستقلان: كل واحد يُطلب إن فُعّل وحده. */
  function practicalEnabled(subject) {
    return !!(subject && subject.hasPractical);
  }
  function oralEnabled(subject) {
    return !!(subject && subject.hasOral);
  }

  /* تذكير هادئ بالنسخ الاحتياطي الخارجي: مستحق إن فُعّل ولم
     تُصدَّر نسخة منذ المدة المضبوطة (أسبوع افتراضيًا)، ولم
     يُذكَّر الأستاذ منذ يوم على الأقل حتى لا يصبح مزعجًا. */
  function backupReminderStatus(options) {
    options = options || {};
    var now = Number(options.now) || Date.now();
    var days = Math.max(1, Number(options.days) || 7);
    var lastExportAt = options.lastExportAt ? Date.parse(options.lastExportAt) : NaN;
    var lastRemindedAt = options.lastRemindedAt ? Date.parse(options.lastRemindedAt) : NaN;
    var hasData = options.hasData !== false;
    var enabled = options.enabled !== false;
    var daysSinceExport = Number.isFinite(lastExportAt)
      ? Math.floor((now - lastExportAt) / DAY_MS) : null;
    var due = enabled && hasData &&
      (daysSinceExport === null || daysSinceExport >= days);
    var snoozed = Number.isFinite(lastRemindedAt) && now - lastRemindedAt < DAY_MS;
    return {
      due: due && !snoozed,
      overdue: due,
      daysSinceExport: daysSinceExport,
      neverExported: daysSinceExport === null,
      intervalDays: days
    };
  }

  /* قائمة العلامات الناقصة مجمعة بالأقسام. تحترم المكونات
     المفعلة وأوزان قواعد الحساب: مكون وزنه 0 لا يُطلب،
     والتطبيقي/الشفهي لا يُطلب إلا إن فُعّل في الإعدادات
     (وعند تفعيله يملأ الصفر التلقائي الخانة فلا تظهر ناقصة).
     التقويم المستمر محسوب تلقائيًا من التتبع فلا يُعد ناقصًا
     إلا إن مرّرت الواجهة قيمة فارغة صراحة. لا تغيير لأي علامة. */
  function missingMarks(students, groups, subject, rule) {
    rule = rule || {};
    var groupNameById = {};
    (groups || []).forEach(function (group) {
      groupNameById[String(group.id)] = group.name || 'بدون قسم';
    });
    var required = COMPONENTS.filter(function (component) {
      if (Number(rule[component.key]) <= 0) return false;
      if (component.key === 'practical' && !practicalEnabled(subject)) return false;
      if (component.key === 'oral' && !oralEnabled(subject)) return false;
      return true;
    });
    var byGroup = {};
    var totalStudents = 0;
    var totalMissing = 0;
    (students || []).forEach(function (student) {
      var missing = required.filter(function (component) {
        var value = component.key === 'continuous' && student._continuousValue !== undefined
          ? student._continuousValue : student[component.field];
        return isMissing(value);
      }).map(function (component) {
        return { key: component.key, field: component.field, label: component.label };
      });
      if (!missing.length) return;
      var groupId = student.groupId === undefined ? null : student.groupId;
      var key = String(groupId);
      if (!byGroup[key]) {
        byGroup[key] = {
          groupId: groupId,
          groupName: groupNameById[key] || 'بدون قسم',
          students: [],
          missingCount: 0
        };
      }
      byGroup[key].students.push({
        id: student.id,
        name: student.name || '—',
        groupId: groupId,
        missing: missing,
        missingLabels: missing.map(function (item) { return item.label; })
      });
      byGroup[key].missingCount += missing.length;
      totalStudents += 1;
      totalMissing += missing.length;
    });
    var groupList = Object.keys(byGroup).map(function (key) { return byGroup[key]; });
    groupList.sort(function (a, b) {
      return String(a.groupName).localeCompare(String(b.groupName), 'ar');
    });
    groupList.forEach(function (group) {
      group.students.sort(function (a, b) {
        return String(a.name).localeCompare(String(b.name), 'ar');
      });
      group.studentCount = group.students.length;
    });
    return {
      groups: groupList,
      totalStudents: totalStudents,
      totalMissing: totalMissing,
      requiredComponents: required.map(function (component) { return component.key; })
    };
  }

  function rowAverage(row, rule) {
    /* المتوسط: الصيغة الرسمية [(المستمر+الفرض)÷2 + الاختبار×2]÷3
       عبر منطق المواد المشترك، والناقص يمنع المعدل كما كان. */
    if (rule && rule.formula === 'middle') {
      var core = global.TeacherAssistantSubjects;
      if (!core || !core.middleSubjectAverage) return null;
      var value = core.middleSubjectAverage(row || {}, rule, true);
      return value === null ? null : Math.round(value * 100) / 100;
    }
    var parts = [];
    COMPONENTS.forEach(function (component) {
      var weight = Number(rule && rule[component.key]) || 0;
      if (weight <= 0) return;
      var value = row ? row[component.key] : null;
      if (isMissing(value)) return;
      parts.push([Number(value), weight]);
    });
    /* المعدل لا يُحسب إلا بكل المكونات المطلوبة حاضرة،
       كما في تحليل الإحصاءات الحالي تمامًا. */
    var requiredCount = COMPONENTS.filter(function (component) {
      return Number(rule && rule[component.key]) > 0;
    }).length;
    if (!parts.length || parts.length < requiredCount) return null;
    var denominator = parts.reduce(function (sum, part) { return sum + part[1]; }, 0);
    if (!denominator) return null;
    var value = parts.reduce(function (sum, part) {
      return sum + part[0] * part[1];
    }, 0) / denominator;
    return Math.round(value * 100) / 100;
  }

  var RANGES = [
    ['أقل من 8', 0, 8], ['من 8 إلى أقل من 10', 8, 10],
    ['من 10 إلى أقل من 12', 10, 12], ['من 12 إلى أقل من 14', 12, 14],
    ['من 14 إلى أقل من 16', 14, 16], ['من 16 إلى أقل من 18', 16, 18],
    ['من 18 إلى 20', 18, 20.01]
  ];

  function summarizeAverages(values) {
    var complete = (values || []).filter(function (value) {
      return value !== null && value !== undefined && Number.isFinite(Number(value));
    }).map(Number).sort(function (a, b) { return a - b; });
    var count = complete.length;
    var average = count ? complete.reduce(function (s, v) { return s + v; }, 0) / count : null;
    var median = count
      ? (count % 2 ? complete[(count - 1) / 2]
        : (complete[count / 2 - 1] + complete[count / 2]) / 2)
      : null;
    var passed = complete.filter(function (value) { return value >= 10; }).length;
    return {
      count: count,
      average: average === null ? null : Math.round(average * 100) / 100,
      median: median === null ? null : Math.round(median * 100) / 100,
      passed: passed,
      successRate: count ? Math.round(passed / count * 1000) / 10 : null,
      distribution: RANGES.map(function (range) {
        var inRange = complete.filter(function (value) {
          return value >= range[1] && value < range[2];
        }).length;
        return {
          label: range[0],
          count: inRange,
          percent: count ? Math.round(inRange / count * 1000) / 10 : 0
        };
      })
    };
  }

  function delta(current, previous, digits) {
    if (current === null || current === undefined ||
        previous === null || previous === undefined) return null;
    var factor = Math.pow(10, digits === undefined ? 2 : digits);
    return Math.round((Number(current) - Number(previous)) * factor) / factor;
  }

  /* مقارنة الفصل الحالي بالسابق: صفوف حالية وصفوف أرشيف
     بنفس شكل المكونات، وقاعدة حساب واحدة، فتخرج مؤشرات
     وفروقات وتوزيعان متقابلان دون مساس بحسابات الإحصاءات. */
  function compareTerms(currentRows, previousRows, rule) {
    var current = summarizeAverages((currentRows || []).map(function (row) {
      return rowAverage(row, rule);
    }));
    var previous = summarizeAverages((previousRows || []).map(function (row) {
      return rowAverage(row, rule);
    }));
    return {
      current: current,
      previous: previous,
      averageDelta: delta(current.average, previous.average),
      medianDelta: delta(current.median, previous.median),
      successRateDelta: delta(current.successRate, previous.successRate, 1),
      distribution: current.distribution.map(function (bucket, index) {
        var before = previous.distribution[index] || { count: 0, percent: 0 };
        return {
          label: bucket.label,
          currentCount: bucket.count,
          currentPercent: bucket.percent,
          previousCount: before.count,
          previousPercent: before.percent,
          percentDelta: delta(bucket.percent, before.percent, 1)
        };
      })
    };
  }

  /* اختيار أرشيف الفصل السابق: أقرب فصل قبل الحالي في نفس
     الموسم والمادة، وإلا أحدث أرشيف مختلف عن الحالي. */
  function previousTermArchive(archives, currentTerm, schoolYear, subject) {
    var candidates = (archives || []).filter(function (archive) {
      return archive && archive.term && archive.term !== currentTerm &&
        (!schoolYear || !archive.schoolYear || archive.schoolYear === schoolYear) &&
        (!subject || !archive.subject || archive.subject === subject) &&
        (archive.scores || []).length;
    });
    if (!candidates.length) return null;
    var currentIndex = TERMS.indexOf(currentTerm);
    candidates.sort(function (a, b) {
      var aIndex = TERMS.indexOf(a.term);
      var bIndex = TERMS.indexOf(b.term);
      var aBefore = currentIndex < 0 || aIndex < currentIndex ? 0 : 1;
      var bBefore = currentIndex < 0 || bIndex < currentIndex ? 0 : 1;
      if (aBefore !== bBefore) return aBefore - bBefore;
      if (aIndex !== bIndex) return bIndex - aIndex;
      var byScore = (b.scoredCount || 0) - (a.scoredCount || 0);
      if (byScore) return byScore;
      return String(b.archivedAt || '').localeCompare(String(a.archivedAt || ''));
    });
    return candidates[0];
  }

  var api = {
    COMPONENTS: COMPONENTS,
    TERMS: TERMS,
    isMissing: isMissing,
    practicalEnabled: practicalEnabled,
    backupReminderStatus: backupReminderStatus,
    missingMarks: missingMarks,
    rowAverage: rowAverage,
    summarizeAverages: summarizeAverages,
    compareTerms: compareTerms,
    previousTermArchive: previousTermArchive
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantRoundTwo = api;
})(typeof window !== 'undefined' ? window : globalThis);
