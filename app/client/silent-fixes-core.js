/* رفيق الأستاذ — إصلاحات صامتة (الجولة أ): أمان التلاميذ، الجدول، القرعة.
   دوال نقية قابلة للاختبار دون واجهة. */
(function (global) {
  'use strict';

  function cleanText(v) { return String(v == null ? '' : v).replace(/\s+/g, ' ').trim(); }
  function latinDigits(v) {
    return String(v == null ? '' : v).replace(/[٠-٩]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.indexOf(d); });
  }
  /* تطبيع وقت: 8:00 و٨:٠٠ تصبحان 08:00، وغير الصالح فارغ. */
  function normalizeClock(value) {
    var text = latinDigits(value).trim();
    var m = text.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
    if (!m) return '';
    return String(Number(m[1])).padStart(2, '0') + ':' + m[2];
  }
  function clockMinutes(value) {
    var c = normalizeClock(value);
    if (!c) return null;
    var p = c.split(':');
    return Number(p[0]) * 60 + Number(p[1]);
  }
  function slotEnd(slot, durationMinutes) {
    var end = normalizeClock(slot && slot.end);
    if (end) return end;
    var start = clockMinutes(slot && slot.start);
    if (start == null) return '';
    var total = (start + (Number(durationMinutes) > 0 ? Number(durationMinutes) : 60)) % 1440;
    return String(Math.floor(total / 60)).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
  /* تعارض حصتين في اليوم نفسه: تداخل زمني فعلي، لا مجرد بداية واحدة. */
  function slotsConflict(a, b) {
    if (!a || !b || a.day !== b.day) return false;
    var aS = clockMinutes(a.start), aE = clockMinutes(slotEnd(a));
    var bS = clockMinutes(b.start), bE = clockMinutes(slotEnd(b));
    if (aS == null || bS == null || aE == null || bE == null) return false;
    if (aE <= aS) aE += 1440;
    if (bE <= bS) bE += 1440;
    return aS < bE && bS < aE;
  }
  function findSlotConflict(slots, candidate, ignoreId) {
    return (slots || []).find(function (slot) {
      if (ignoreId != null && String(slot.id) === String(ignoreId)) return false;
      return slotsConflict(slot, candidate);
    }) || null;
  }
  var DAY_KEYS = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];
  function localISO(date) {
    return date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
  }
  /* الحصة القادمة فعلًا: أقرب بداية مستقبلية عبر الأيام، متخطية
     تواريخ الإيقاف (عطل/اختبارات/نهاية أسبوع) عبر isPausedDate(iso).
     الحصة الجارية الآن لا تُعد قادمة. يبحث حتى 21 يومًا. */
  function nextUpcomingSlot(slots, now, isPausedDate) {
    var base = now instanceof Date ? now : new Date(now || Date.now());
    var best = null;
    (slots || []).forEach(function (slot) {
      var start = normalizeClock(slot && slot.start);
      var dayIndex = DAY_KEYS.indexOf(slot && slot.day);
      if (!start || dayIndex < 0) return;
      for (var add = 0; add < 21; add++) {
        var date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
        if (date.getDay() !== dayIndex) continue;
        var parts = start.split(':');
        date.setHours(Number(parts[0]), Number(parts[1]), 0, 0);
        if (date <= base) continue;
        if (typeof isPausedDate === 'function' && isPausedDate(localISO(date))) continue;
        if (!best || date < best.at) best = { slot: slot, at: date, dateISO: localISO(date) };
        break;
      }
    });
    return best;
  }
  /* هل اللحظة داخل فترة إيقاف؟ تُمرَّر فترات {start,end} بتاريخ ISO. */
  function dateInPeriods(iso, periods) {
    return (periods || []).some(function (p) { return p && p.start && iso >= p.start && iso <= (p.end || p.start); });
  }

  /* ---- أمان التلاميذ ---- */
  /* تطبيع كامل لمطابقة الأسماء المكررة: همزات وألفات، ة/ه، ي/ى،
     تشكيل وتطويل، أرقام عربية، وإلغاء كل الفراغات والترقيم
     (عبدالرحمان = عبد الرحمان). للمقارنة فقط. */
  function normalizeNameKey(value) {
    return latinDigits(cleanText(value))
      .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[ً-ٰٟـ]/g, '')
      .replace(/[\s\u00a0._'\-،,;:\/\\()]+/g, '')
      .toLowerCase();
  }
  function nameTokens(value) {
    return latinDigits(cleanText(value))
      .replace(/[أإآٱ]/g, 'ا').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/ة/g, 'ه').replace(/ى/g, 'ي')
      .replace(/[ً-ٰٟـ]/g, '')
      .toLowerCase().split(/[\s\u00a0._'\-،,;:\/\\()]+/).filter(Boolean);
  }
  /* تكرار قريب: كلمات الاسم الأقصر (كلمتان على الأقل) محتواة كلها
     في الأطول مع تطابق أول كلمة أو آخرها. أخوان باسمين مختلفين لا
     يحققان الاحتواء. اقتراح فقط؛ الدمج بتأكيد المستخدم دائمًا. */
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
  function studentDataCheck(students, groups) {
    var list = students || [];
    var groupIds = {};
    (groups || []).forEach(function (g) { groupIds[String(g.id)] = true; });
    var byNameGroup = {}, byReg = {};
    list.forEach(function (s) {
      var nk = normalizeNameKey(s.name) + '|' + String(s.groupId);
      (byNameGroup[nk] = byNameGroup[nk] || []).push(s);
      var reg = cleanText(s.regId);
      if (reg) (byReg[reg] = byReg[reg] || []).push(s);
    });
    var duplicates = Object.keys(byNameGroup).filter(function (k) { return byNameGroup[k].length > 1; })
      .map(function (k) { return byNameGroup[k]; });
    var duplicateRegIds = Object.keys(byReg).filter(function (k) { return byReg[k].length > 1; })
      .map(function (k) { return { regId: k, students: byReg[k] }; });
    var orphans = list.filter(function (s) { return !groupIds[String(s.groupId)]; });
    var missing = {
      gender: list.filter(function (s) { return !cleanText(s.gender); }),
      birthDate: list.filter(function (s) { return !cleanText(s.birthDate); }),
      regId: list.filter(function (s) { return !cleanText(s.regId); })
    };
    var dupByGroup = {};
    duplicates.forEach(function (set) {
      var gid = String(set[0].groupId);
      if (!dupByGroup[gid]) dupByGroup[gid] = { groupId: set[0].groupId, sets: 0, extra: 0 };
      dupByGroup[gid].sets++;
      dupByGroup[gid].extra += set.length - 1;
    });
    var duplicateClasses = Object.keys(dupByGroup).map(function (k) {
      var item = dupByGroup[k];
      item.before = list.filter(function (s) { return String(s.groupId) === k; }).length;
      item.after = item.before - item.extra;
      return item;
    });
    /* أزواج التكرار القريب داخل القسم نفسه، دون أزواج التكرار الكامل. */
    var nearDuplicates = [];
    for (var i = 0; i < list.length; i++) {
      for (var j = i + 1; j < list.length; j++) {
        var a = list[i], b = list[j];
        if (String(a.groupId) !== String(b.groupId)) continue;
        if (normalizeNameKey(a.name) === normalizeNameKey(b.name)) continue;
        if (isNearDuplicateName(a.name, b.name)) {
          nearDuplicates.push({ groupId: a.groupId, pair: [a, b] });
        }
      }
    }
    return {
      duplicates: duplicates,
      duplicateClasses: duplicateClasses,
      nearDuplicates: nearDuplicates,
      duplicateRegIds: duplicateRegIds,
      orphans: orphans,
      missing: missing,
      totalIssues: duplicates.length + nearDuplicates.length + duplicateRegIds.length + orphans.length +
        missing.gender.length + missing.birthDate.length + missing.regId.length
    };
  }
  /* خطة دمج تلميذين: الأساسي يحتفظ بمعرفه، تُملأ خاناته الفارغة من
     الثاني، ولا تُطمس علامة موجودة. تعيد السجل المدمج فقط؛ نقل
     السجلات والملاحظات مسؤولية الواجهة بمعرف الأساسي. */
  function mergeStudentRecords(primary, secondary) {
    var merged = Object.assign({}, secondary, primary);
    ['gender', 'birthDate', 'regId', 'guardianName', 'guardianPhone', 'photoDataUrl', 'continuousScore', 'practicalScore', 'testScore', 'examScore'].forEach(function (field) {
      var cur = primary ? primary[field] : null;
      if (cur === null || cur === undefined || cur === '') merged[field] = secondary ? secondary[field] : cur;
    });
    merged.id = primary.id;
    merged.name = primary.name;
    merged.groupId = primary.groupId;
    return merged;
  }
  function deletionImpact(student, behaviorLogs, studentNotes) {
    var id = String(student && student.id);
    var logs = (behaviorLogs || []).filter(function (x) { return String(x.studentId) === id; });
    var notes = (studentNotes || []).filter(function (x) { return String(x.studentId) === id; });
    var marks = ['continuousScore', 'practicalScore', 'testScore', 'examScore']
      .filter(function (f) { return student && student[f] !== null && student[f] !== undefined && student[f] !== ''; }).length;
    return { logs: logs.length, notes: notes.length, marks: marks };
  }

  /* ---- القرعة ---- */
  function normalizedGender(student) {
    var v = cleanText(student && student.gender).toLowerCase();
    if (['ذكر', 'ذكور', 'male', 'm', 'boy'].indexOf(v) >= 0) return 'male';
    if (['أنثى', 'انثى', 'إناث', 'اناث', 'female', 'f', 'girl'].indexOf(v) >= 0) return 'female';
    return 'unknown';
  }
  /* تقسيم متوازن فوجين: توازن الجنس والنتائج معًا. داخل كل جنس
     يُرتَّب بالعلامة تنازليًا ويُوزَّع ثعبانيًا (1،2،2،1...) فيتعادل
     مجموعا الفوجين تقريبًا ويتقارب عددا الجنسين. حتمي بلا عشوائية
     حتى يبقى الفوج ثابتًا ما دامت البيانات ثابتة. */
  function balancedSplit(students, gradeOf) {
    var grade = typeof gradeOf === 'function' ? gradeOf : function () { return 0; };
    var groups = { male: [], female: [], unknown: [] };
    (students || []).forEach(function (s) { groups[normalizedGender(s)].push(s); });
    var first = [], second = [], offset = 0;
    ['male', 'female', 'unknown'].forEach(function (key) {
      var sorted = groups[key].slice().sort(function (a, b) {
        return (Number(grade(b)) || 0) - (Number(grade(a)) || 0) ||
          cleanText(a.name).localeCompare(cleanText(b.name), 'ar');
      });
      sorted.forEach(function (s, i) {
        /* الثعبان يستمر من جنس لآخر ولا يبدأ من جديد، فلا تتكدس
           أعلى النتائج من الجنسين في الفوج نفسه (وصفي سنة أولى). */
        var seq = offset + i;
        var round = Math.floor(seq / 2);
        var toFirst = round % 2 === 0 ? seq % 2 === 0 : seq % 2 === 1;
        (toFirst ? first : second).push(s);
      });
      offset += sorted.length;
    });
    return [first, second];
  }
  /* اختيار قرعة واحد: يستبعد من اختير في الدورة؛ عند اكتمال الدورة
     يعلن دورة جديدة صراحة ويستبعد آخر مختار من أول اختيار فيها
     إن وُجد بديل، فلا يتكرر نفسه مرتين عبر الحد. */
  function drawPick(pool, historyIds, lastPickedId, randomValue) {
    var list = pool || [];
    if (!list.length) return null;
    var history = (historyIds || []).map(String);
    var remaining = list.filter(function (s) { return history.indexOf(String(s.id)) < 0; });
    var newCycle = false;
    var candidates = remaining;
    if (!candidates.length) {
      newCycle = true;
      candidates = list.filter(function (s) { return String(s.id) !== String(lastPickedId); });
      if (!candidates.length) candidates = list;
    }
    var r = typeof randomValue === 'number' ? randomValue : Math.random();
    var index = Math.min(candidates.length - 1, Math.max(0, Math.floor(r * candidates.length)));
    var picked = candidates[index];
    return {
      picked: picked,
      newCycle: newCycle,
      history: newCycle ? [picked.id] : history.concat([picked.id]).map(function (id) {
        var found = list.find(function (s) { return String(s.id) === String(id); });
        return found ? found.id : id;
      }),
      chosenCount: newCycle ? 1 : history.length + 1,
      totalCount: list.length
    };
  }


  /* ---- الجولة ج: نوع الحصة والفوج والاستثناءات وأسبوع الأستاذ ---- */
  var SLOT_TYPES = { theory:'نظري', practical:'تطبيقي مخبر', test:'فرض', remedial:'استدراك', guard:'حراسة' };
  var SLOT_TEAMS = { full:'القسم كامل', team1:'الفوج 1', team2:'الفوج 2' };
  var ROOM_TYPES = { standard:'قاعة عادية', lab:'مخبر' };
  var EXCEPTION_KINDS = { cancel:'إلغاء', makeup:'تعويض', swap:'تبديل', guard:'حراسة' };
  function normalizeSlot(slot) {
    var row = Object.assign({}, slot || {});
    row.start = normalizeClock(row.start) || cleanText(row.start);
    row.end = slotEnd(row);
    if (!SLOT_TYPES[row.type]) row.type = 'theory';
    if (!SLOT_TEAMS[row.team]) row.team = 'full';
    row.subject = cleanText(row.subject);
    row.room = cleanText(row.room);
    if (!ROOM_TYPES[row.roomType]) row.roomType = /مخبر|lab/i.test(row.room) || row.type === 'practical' ? 'lab' : 'standard';
    return row;
  }
  function slotTypeLabel(slot) { return SLOT_TYPES[normalizeSlot(slot).type]; }
  function slotTeamLabel(slot) { return SLOT_TEAMS[normalizeSlot(slot).team]; }
  function slotRoomLabel(slot) {
    var row = normalizeSlot(slot);
    return row.room || ROOM_TYPES[row.roomType];
  }
  function slotSummary(slot) {
    var row = normalizeSlot(slot);
    return [SLOT_TYPES[row.type], SLOT_TEAMS[row.team], row.subject, slotRoomLabel(row)].filter(Boolean).join(' · ');
  }
  /* نوع تسجيل الدرس المقترح من نوع حصة الجدول. */
  function lessonTypeForSlot(slot) {
    var type = normalizeSlot(slot).type;
    if (type === 'practical') return 'practical';
    if (type === 'test') return 'assessment';
    return 'theory';
  }
  function normalizeException(item) {
    var row = Object.assign({}, item || {});
    if (!EXCEPTION_KINDS[row.kind]) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(cleanText(row.dateISO))) return null;
    row.id = cleanText(row.id) || ('exc-' + row.dateISO + '-' + row.kind + '-' + cleanText(row.slotId));
    row.dateISO = cleanText(row.dateISO);
    row.slotId = row.slotId == null ? null : row.slotId;
    row.groupId = Number(row.groupId) || 0;
    row.start = normalizeClock(row.start);
    row.end = row.start ? slotEnd(row) : '';
    if (!SLOT_TYPES[row.type]) row.type = row.kind === 'guard' ? 'guard' : 'theory';
    if (!SLOT_TEAMS[row.team]) row.team = 'full';
    row.subject = cleanText(row.subject);
    row.room = cleanText(row.room);
    if (!ROOM_TYPES[row.roomType]) row.roomType = /مخبر|lab/i.test(row.room) || row.type === 'practical' ? 'lab' : 'standard';
    row.note = cleanText(row.note);
    if ((row.kind === 'cancel' || row.kind === 'swap') && row.slotId == null) return null;
    if ((row.kind === 'makeup' || row.kind === 'swap') && (!row.groupId || !row.start)) return null;
    if (row.kind === 'guard' && !row.start) return null;
    return row;
  }
  function normalizeExceptions(list) {
    var seen = {}, out = [];
    (list || []).forEach(function (item) {
      var row = normalizeException(item);
      if (!row || seen[row.id]) return;
      seen[row.id] = true; out.push(row);
    });
    return out.sort(function (a, b) { return (a.dateISO + a.start).localeCompare(b.dateISO + b.start); });
  }
  function dayKeyForISO(iso) {
    var p = String(iso || '').split('-').map(Number);
    if (p.length !== 3) return '';
    return DAY_KEYS[new Date(p[0], p[1] - 1, p[2]).getDay()];
  }
  /* الحصص الفعلية في تاريخ محدد: الجدول الثابت بعد تطبيق استثناءات
     ذلك اليوم فقط (إلغاء/تبديل يحذف أو يستبدل، تعويض/حراسة يضيف). */
  function effectiveSlotsForDate(slots, exceptions, dateISO) {
    var day = dayKeyForISO(dateISO);
    var rows = (slots || []).filter(function (s) { return s && s.day === day; }).map(normalizeSlot);
    normalizeExceptions(exceptions).filter(function (e) { return e.dateISO === dateISO; }).forEach(function (e) {
      if (e.kind === 'cancel') {
        rows = rows.filter(function (s) { return String(s.id) !== String(e.slotId); });
      } else if (e.kind === 'swap') {
        rows = rows.filter(function (s) { return String(s.id) !== String(e.slotId); });
        rows.push(normalizeSlot(Object.assign({}, e, { id:'exc:' + e.id, day:day, exceptionKind:'swap', baseSlotId:e.slotId })));
      } else {
        rows.push(normalizeSlot(Object.assign({}, e, { id:'exc:' + e.id, day:day, exceptionKind:e.kind, baseSlotId:null })));
      }
    });
    return rows.sort(function (a, b) { return String(a.start).localeCompare(String(b.start)); });
  }
  function nextEffectiveSlot(slots, exceptions, now, isPausedDate) {
    var base = now instanceof Date ? now : new Date(now || Date.now());
    for (var add = 0; add < 21; add++) {
      var date = new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
      var iso = localISO(date);
      if (typeof isPausedDate === 'function' && isPausedDate(iso)) continue;
      var rows = effectiveSlotsForDate(slots, exceptions, iso);
      for (var i = 0; i < rows.length; i++) {
        var start = normalizeClock(rows[i].start);
        if (!start) continue;
        var at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), Number(start.slice(0,2)), Number(start.slice(3,5)), 0, 0);
        if (at > base) return { slot: rows[i], at: at, dateISO: iso };
      }
    }
    return null;
  }
  function currentEffectiveSlot(slots, exceptions, now) {
    var base = now instanceof Date ? now : new Date(now || Date.now());
    var iso = localISO(base);
    var clock = String(base.getHours()).padStart(2,'0') + ':' + String(base.getMinutes()).padStart(2,'0');
    return effectiveSlotsForDate(slots, exceptions, iso).find(function (s) {
      return normalizeClock(s.start) && normalizeClock(s.start) <= clock && clock < slotEnd(s);
    }) || null;
  }
  function weeklyHoursByGroup(slots) {
    var map = {};
    (slots || []).forEach(function (slot) {
      var row = normalizeSlot(slot);
      var start = clockMinutes(row.start), end = clockMinutes(row.end);
      if (start == null || end == null || !row.groupId) return;
      if (end <= start) end += 1440;
      var key = String(row.groupId);
      map[key] = Math.round(((map[key] || 0) + (end - start) / 60) * 100) / 100;
    });
    return map;
  }
  function countdownLabel(minutes) {
    var m = Math.max(0, Math.round(Number(minutes) || 0));
    if (m < 60) return 'بعد ' + m + ' دقيقة';
    var h = Math.floor(m / 60), rest = m % 60;
    return 'بعد ' + h + ' ساعة' + (rest ? ' و' + rest + ' دقيقة' : '');
  }

  /* صفوف شبكة جدول التوقيت على حدود الحصص الفعلية (1.6.82):
     الحدود هي بدايات الحصص ونهاياتها الحقيقية، تضاف إليها حدود
     افتراضية ساعية لخلايا الإضافة في الفراغ، لكن أي حد افتراضي
     يقع داخل حصة (مثل 14:00 داخل 13:30-14:30) يُحذف حتى لا
     تظهر الحصة منتهية عند وقت وهمي. كل صف فترة [بداية، نهاية)
     وارتفاعه يتناسب مع مدته، فالحصص المتتالية متصلة بلا فراغ. */
  /* ---- التعليم الابتدائي (جولة الأطوار د، 1.6.96) ----
     الأسبوع الأحد-الخميس، الثلاثاء صباحًا فقط افتراضيًا، حصة
     45 دقيقة. دوام واحد: صباح 08:00-11:15 ومساء 13:00-16:15
     (ينتهي أبكر حسب السنة)؛ دوامان: فوجان متناوبان بفترات
     2سا15. كلها افتراضيات قابلة للتعديل يدويًا في كل حصة،
     ولا تمنع حصة يدوية خارجها (تعويض/استدراك). */
  var PRIMARY_DAYS = [
    { key: 'sunday', label: 'الأحد' }, { key: 'monday', label: 'الإثنين' },
    { key: 'tuesday', label: 'الثلاثاء' }, { key: 'wednesday', label: 'الأربعاء' },
    { key: 'thursday', label: 'الخميس' }
  ];
  var PRIMARY_SHIFT_LABELS = { single: 'دوام واحد', double: 'دوامان' };
  function normalizePrimaryShift(value) { return value === 'double' ? 'double' : 'single'; }
  function primarySessionTimes(shift, day) {
    var single = [
      ['08:00','08:45'], ['08:45','09:30'], ['09:45','10:30'], ['10:30','11:15'],
      ['13:00','13:45'], ['13:45','14:30'], ['14:45','15:30'], ['15:30','16:15']
    ];
    var doubleShift = [
      ['08:00','08:45'], ['08:45','09:30'], ['09:30','10:15'],
      ['10:20','11:05'], ['11:05','11:50'], ['11:50','12:35'],
      ['12:40','13:25'], ['13:25','14:10'], ['14:10','14:55'],
      ['15:00','15:45'], ['15:45','16:30'], ['16:30','17:15']
    ];
    var list = normalizePrimaryShift(shift) === 'double' ? doubleShift : single;
    /* مساء الثلاثاء راحة افتراضيًا في الابتدائي؛ الحصة اليدوية
       أو الاستثناء في ذلك المساء يبقيان ممكنين ولا يُحذفان. */
    if (day === 'tuesday') list = list.filter(function (t) { return t[0] < '12:00'; });
    return list.map(function (t) {
      return { start: t[0], end: t[1], minutes: clockMinutes(t[1]) - clockMinutes(t[0]) };
    });
  }
  function primaryDefaultEnd(start, shift, day) {
    var clock = normalizeClock(start);
    var hit = primarySessionTimes(shift, day).find(function (t) { return t.start === clock; });
    if (hit) return hit.end;
    return slotEnd({ start: clock }, 45);
  }
  /* نمط أستاذ الابتدائي مستنتج من حصصه لا يُسأل عنه: قسم واحد
     ومواد كثيرة (أستاذ العربية) أو أقسام كثيرة (لغات/بدنية). */
  function timetableMode(slots) {
    var groupIds = {}, subjects = {};
    (slots || []).forEach(function (slot) {
      if (slot && slot.groupId) groupIds[String(slot.groupId)] = true;
      if (slot && cleanText(slot.subject)) subjects[cleanText(slot.subject)] = true;
    });
    var groups = Object.keys(groupIds), subjectNames = Object.keys(subjects);
    return {
      kind: !groups.length ? 'empty' : (groups.length === 1 ? 'one-class' : 'many-classes'),
      groupIds: groups, subjects: subjectNames
    };
  }
  function primaryGridRows(slots, shift) {
    var seen = {}, rows = [];
    function add(start, end) {
      var key = start + '-' + end;
      if (!start || !end || seen[key]) return;
      seen[key] = true;
      rows.push({ start: start, end: end, minutes: Math.max(1, clockMinutes(end) - clockMinutes(start)) });
    }
    primarySessionTimes(shift).forEach(function (t) { add(t.start, t.end); });
    (slots || []).forEach(function (slot) {
      var start = normalizeClock(slot && slot.start);
      if (start) add(start, slotEnd(slot, 45));
    });
    return rows.sort(function (a, b) { return a.start.localeCompare(b.start) || a.end.localeCompare(b.end); });
  }

  function timetableGridRows(slots, options) {
    if (options && options.stage === 'primary') return primaryGridRows(slots, options.primaryShift);
    var defaults = ['08:00','09:00','10:00','11:00','12:00','13:00','14:00','15:00','16:00','17:00'];
    var spans = [];
    (slots || []).forEach(function (slot) {
      var start = clockMinutes(slot && slot.start);
      var end = clockMinutes(slotEnd(slot));
      if (start == null || end == null) return;
      if (end <= start) end += 1440;
      spans.push({ start: start, end: end });
    });
    var boundarySet = {};
    spans.forEach(function (span) { boundarySet[span.start] = true; boundarySet[span.end] = true; });
    defaults.forEach(function (clock) {
      var m = clockMinutes(clock);
      var inside = spans.some(function (span) { return span.start < m && m < span.end; });
      if (!inside) boundarySet[m] = true;
    });
    var boundaries = Object.keys(boundarySet).map(Number).sort(function (a, b) { return a - b; });
    function label(minutes) {
      var m = ((minutes % 1440) + 1440) % 1440;
      return String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    }
    var rows = [];
    for (var i = 0; i + 1 < boundaries.length; i++) {
      rows.push({ start: label(boundaries[i]), end: label(boundaries[i + 1]), minutes: boundaries[i + 1] - boundaries[i] });
    }
    return rows;
  }

  global.TeacherAssistantSilentFixes = {
    normalizeClock: normalizeClock,
    clockMinutes: clockMinutes,
    slotEnd: slotEnd,
    slotsConflict: slotsConflict,
    findSlotConflict: findSlotConflict,
    nextUpcomingSlot: nextUpcomingSlot,
    dateInPeriods: dateInPeriods,
    localISO: localISO,
    normalizeNameKey: normalizeNameKey,
    nameTokens: nameTokens,
    isNearDuplicateName: isNearDuplicateName,
    studentDataCheck: studentDataCheck,
    mergeStudentRecords: mergeStudentRecords,
    deletionImpact: deletionImpact,
    balancedSplit: balancedSplit,
    drawPick: drawPick,
    SLOT_TYPES: SLOT_TYPES, SLOT_TEAMS: SLOT_TEAMS, ROOM_TYPES: ROOM_TYPES, EXCEPTION_KINDS: EXCEPTION_KINDS,
    normalizeSlot: normalizeSlot, slotTypeLabel: slotTypeLabel, slotTeamLabel: slotTeamLabel,
    slotRoomLabel: slotRoomLabel, slotSummary: slotSummary, lessonTypeForSlot: lessonTypeForSlot,
    normalizeException: normalizeException, normalizeExceptions: normalizeExceptions,
    effectiveSlotsForDate: effectiveSlotsForDate, nextEffectiveSlot: nextEffectiveSlot,
    currentEffectiveSlot: currentEffectiveSlot, weeklyHoursByGroup: weeklyHoursByGroup,
    countdownLabel: countdownLabel, timetableGridRows: timetableGridRows,
    PRIMARY_DAYS: PRIMARY_DAYS, PRIMARY_SHIFT_LABELS: PRIMARY_SHIFT_LABELS,
    normalizePrimaryShift: normalizePrimaryShift, primarySessionTimes: primarySessionTimes,
    primaryDefaultEnd: primaryDefaultEnd, timetableMode: timetableMode, primaryGridRows: primaryGridRows
  };
})(typeof window !== 'undefined' ? window : globalThis);
