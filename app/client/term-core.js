/* رفيق الأستاذ — منطق الفصول الدراسية.
   عند تغيير الفصل: تُحفظ نقاط متابعة الفصل السابق في أرشيف فصل
   قابل للاطلاع والاستعادة، وتبدأ نقاط متابعة جديدة فارغة للفصل
   الجديد، دون فقدان التلاميذ والأقسام والإعدادات.
   دوال نقية قابلة للاختبار. */
(function (global) {
  'use strict';

  var SCORE_FIELDS = ['continuousScore', 'practicalScore', 'oralScore', 'testScore', 'examScore'];
  var TERMS = ['الفصل الأول', 'الفصل الثاني', 'الفصل الثالث'];

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function hasScore(student) {
    if (!student) return false;
    if (SCORE_FIELDS.some(function (field) {
      return student[field] !== null && student[field] !== undefined && student[field] !== '';
    })) return true;
    /* علامات أي مادة (مرحلة كل المواد) تُعد نقاطًا للفصل. */
    return Object.keys(student.marks || {}).some(function (key) {
      var marks = student.marks[key] || {};
      return Object.keys(marks).some(function (component) {
        return marks[component] !== null && marks[component] !== undefined && marks[component] !== '';
      });
    });
  }

  function emptySubjectMarks(marks) {
    var cleared = {};
    Object.keys(marks || {}).forEach(function (key) {
      cleared[key] = { continuous: null, practical: null, oral: null, test: null, exam: null };
    });
    return cleared;
  }

  /* بناء أرشيف فصل من الحالة الحالية: لقطة نقاط كل تلميذ،
     وسجلات المتابعة (حضور/سلوك) وملاحظات التلاميذ وحصص الفصل. */
  function buildTermArchive(input) {
    input = input || {};
    var students = input.students || [];
    var behaviorLogs = input.behaviorLogs || [];
    var studentNotes = input.studentNotes || [];
    var lessons = input.lessons || [];
    var scored = students.filter(hasScore);
    return {
      id: input.id || ('term-' + Date.now()),
      kind: 'term',
      term: input.term || '',
      schoolYear: input.schoolYear || '',
      subject: input.subject || '',
      archivedAt: input.archivedAt || new Date().toISOString(),
      studentCount: students.length,
      scoredCount: scored.length,
      behaviorCount: behaviorLogs.length,
      noteCount: studentNotes.length,
      lessonCount: lessons.length,
      scores: students.map(function (student) {
        var entry = {
          studentId: student.id,
          name: student.name || '',
          groupId: student.groupId === undefined ? null : student.groupId
        };
        SCORE_FIELDS.forEach(function (field) {
          entry[field] = student[field] === undefined ? null : student[field];
        });
        /* علامات كل المواد كما هي، حتى تُستعاد مع الفصل كاملة. */
        entry.marks = clone(student.marks || {});
        return entry;
      }),
      behaviorLogs: clone(behaviorLogs),
      studentNotes: clone(studentNotes),
      lessons: clone(lessons)
    };
  }

  /* نقاط متابعة جديدة فارغة: تصفير حقول النقاط فقط،
     مع الحفاظ على هوية التلميذ وقسمه وبقية بياناته. */
  /* كل شيء يُصفَّر عند الانتقال إلى فصل جديد (قرار المستخدم):
     علامات كل المواد والحقول القديمة معًا. */
  function resetStudentsForNewTerm(students) {
    return (students || []).map(function (student) {
      var next = Object.assign({}, student);
      SCORE_FIELDS.forEach(function (field) { next[field] = null; });
      next.marks = emptySubjectMarks(student.marks);
      return next;
    });
  }

  /* تطبيق أرشيف فصل على التلاميذ الحاليين: إعادة نقاطه لمن ما زال
     موجودًا (بالمعرّف أولًا ثم بالاسم والقسم)، دون إضافة أو حذف أحد. */
  function applyTermArchive(students, archive) {
    var scores = (archive && archive.scores) || [];
    var byId = {};
    scores.forEach(function (entry) { byId[String(entry.studentId)] = entry; });
    var restored = 0;
    var updated = (students || []).map(function (student) {
      var entry = byId[String(student.id)];
      if (!entry) {
        entry = scores.filter(function (candidate) {
          return candidate.name && candidate.name === student.name &&
            String(candidate.groupId) === String(student.groupId);
        })[0];
      }
      if (!entry) {
        /* تلميذ لم يكن في هذا الفصل: نقاطه الحالية من فصل آخر،
           تُصفَّر حتى لا تختلط نقاط فصلين تحت اسم واحد. */
        var cleared = Object.assign({}, student);
        SCORE_FIELDS.forEach(function (field) { cleared[field] = null; });
        cleared.marks = emptySubjectMarks(student.marks);
        return cleared;
      }
      restored++;
      var next = Object.assign({}, student);
      SCORE_FIELDS.forEach(function (field) {
        next[field] = entry[field] === undefined ? null : entry[field];
      });
      /* أرشيف قديم بلا marks يبقى على الحقول القديمة كما كان. */
      if (entry.marks) next.marks = clone(entry.marks);
      return next;
    });
    return { students: updated, restoredCount: restored };
  }


  function archiveKey(term, schoolYear, subject) {
    return [term||'', schoolYear||'', subject||''].join('|');
  }
  /* أرشيف فصل بعينه: عند وجود نسخ مكررة (من إصدارات سابقة)
     نختار الأغنى نقاطًا ثم الأحدث، حتى لا يُستعاد أرشيف فارغ. */
  function findTermArchive(archives, term, schoolYear, subject) {
    var matches=(archives||[]).filter(function(a){
      return a && a.term===term &&
        (!schoolYear || !a.schoolYear || a.schoolYear===schoolYear) &&
        (!subject || !a.subject || a.subject===subject);
    });
    matches.sort(function(a,b){
      var byScore=(b.scoredCount||0)-(a.scoredCount||0);
      if (byScore) return byScore;
      return String(b.archivedAt||'').localeCompare(String(a.archivedAt||''));
    });
    return matches[0]||null;
  }

  function summarizeTermArchive(archive) {
    if (!archive) return null;
    return {
      id: archive.id,
      term: archive.term || '',
      schoolYear: archive.schoolYear || '',
      subject: archive.subject || '',
      archivedAt: archive.archivedAt || '',
      studentCount: archive.studentCount || (archive.scores || []).length,
      scoredCount: archive.scoredCount || 0,
      behaviorCount: archive.behaviorCount || (archive.behaviorLogs || []).length,
      noteCount: archive.noteCount || (archive.studentNotes || []).length,
      lessonCount: archive.lessonCount || (archive.lessons || []).length
    };
  }

  function nextTerm(term) {
    var index = TERMS.indexOf(term);
    return index >= 0 && index < TERMS.length - 1 ? TERMS[index + 1] : '';
  }

  var api = {
    SCORE_FIELDS: SCORE_FIELDS,
    TERMS: TERMS,
    buildTermArchive: buildTermArchive,
    resetStudentsForNewTerm: resetStudentsForNewTerm,
    applyTermArchive: applyTermArchive,
    summarizeTermArchive: summarizeTermArchive,
    nextTerm: nextTerm,
    archiveKey: archiveKey,
    findTermArchive: findTermArchive,
    hasScore: hasScore
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantTerms = api;
})(typeof window !== 'undefined' ? window : globalThis);
