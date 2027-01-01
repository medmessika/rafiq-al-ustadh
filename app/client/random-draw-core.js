/* رفيق الأستاذ — السحب العشوائي (الجولة هـ، 1.6.84).
   دوال نقية: ذاكرة عدالة «الأقل مشاركة أولًا» من سجلات المشاركة
   القائمة في التتبع، اختيار عدة تلاميذ دفعة واحدة دون تكرار،
   فرق مخبر متوازنة بالجنس والنتائج، وتخطّي/حذف من سجل الجولة.
   السحب العادل الافتراضي وإعلان اكتمال الدورة من الجولة أ يبقيان
   كما هما في silent-fixes-core؛ هنا امتداد اختياري فقط. */
(function (global) {
  'use strict';

  function idKey(v) { return String(v); }

  function normalizedGender(student) {
    var value = String((student && student.gender) || '').trim().toLowerCase();
    if (['ذكر', 'ذكور', 'male', 'm', 'boy'].indexOf(value) >= 0) return 'male';
    if (['أنثى', 'انثى', 'إناث', 'اناث', 'female', 'f', 'girl'].indexOf(value) >= 0) return 'female';
    return 'unknown';
  }

  /* عدّ مشاركات كل تلميذ من سجلات التتبع القائمة (غير المبررة فقط)،
     لمادة واحدة إن حُددت: الموسوم بمادة أخرى لا يدخل، والقديم بلا
     وسم للمادة الافتراضية. استبعاد غائبي اليوم يبقى لليوم كله. */
  function participationCounts(logs, subjectKey, defaultKey) {
    var counts = {};
    (logs || []).forEach(function (log) {
      if (!log || log.type !== 'participation' || log.justified) return;
      if (subjectKey && ((log.subjectKey || defaultKey || '') !== subjectKey)) return;
      var key = idKey(log.studentId);
      counts[key] = (counts[key] || 0) + 1;
    });
    return counts;
  }

  function countOf(counts, student) {
    return (counts && counts[idKey(student && student.id)]) || 0;
  }

  /* الأقل مشاركة بين المرشحين فقط، فيبقى الاختيار عشوائيًا بينهم. */
  function leastFirstCandidates(candidates, counts) {
    var list = candidates || [];
    if (!list.length) return [];
    var min = Math.min.apply(null, list.map(function (s) { return countOf(counts, s); }));
    return list.filter(function (s) { return countOf(counts, s) === min; });
  }

  function pickIndex(length, randomValue) {
    var r = typeof randomValue === 'number' ? randomValue : Math.random();
    return Math.min(length - 1, Math.max(0, Math.floor(r * length)));
  }

  /* اختيار واحد بذاكرة العدالة: نفس دورة الجولة أ (استبعاد من اختير،
     إعلان دورة جديدة، استبعاد آخر مختار من أول اختيار فيها إن وُجد
     بديل)، ثم تضييق المرشحين إلى الأقل مشاركة قبل العشوائية. */
  function drawPickFair(pool, historyIds, lastPickedId, options) {
    var opts = options || {};
    var list = pool || [];
    if (!list.length) return null;
    var history = (historyIds || []).map(idKey);
    var remaining = list.filter(function (s) { return history.indexOf(idKey(s.id)) < 0; });
    var newCycle = false;
    var candidates = remaining;
    if (!candidates.length) {
      newCycle = true;
      candidates = list.filter(function (s) { return idKey(s.id) !== idKey(lastPickedId); });
      if (!candidates.length) candidates = list;
    }
    if (opts.leastFirst) candidates = leastFirstCandidates(candidates, opts.counts || {});
    var picked = candidates[pickIndex(candidates.length, opts.randomValue)];
    var nextHistory = newCycle ? [picked.id] : history.concat([picked.id]).map(function (id) {
      var found = list.find(function (s) { return idKey(s.id) === idKey(id); });
      return found ? found.id : id;
    });
    return { picked: picked, newCycle: newCycle, history: nextHistory };
  }

  /* عدة تلاميذ دفعة واحدة دون تكرار داخل الدفعة؛ إن اكتملت الدورة
     في وسطها تبدأ دورة جديدة معلنة ولا يتكرر آخر مختار مباشرة.
     مع «الأقل مشاركة أولًا» يُحسب المختار في الدفعة كأنه شارك،
     فينتشر الاختيار على الأقل مشاركة بدل تركيزه. */
  function drawMany(pool, historyIds, count, options) {
    var opts = options || {};
    var list = pool || [];
    var wanted = Math.max(0, Math.min(Math.round(Number(count)) || 0, list.length));
    var history = (historyIds || []).slice();
    var counts = {};
    Object.keys(opts.counts || {}).forEach(function (k) { counts[k] = opts.counts[k]; });
    var picked = [];
    var newCycle = false;
    var lastId = opts.lastPickedId;
    var randoms = Array.isArray(opts.randomValues) ? opts.randomValues.slice() : null;
    while (picked.length < wanted) {
      var result = drawPickFair(list, history, lastId, {
        leastFirst: !!opts.leastFirst,
        counts: counts,
        randomValue: randoms && randoms.length ? randoms.shift() : undefined,
      });
      if (!result) break;
      if (result.newCycle) newCycle = true;
      /* لا تكرار داخل الدفعة حتى بعد بدء دورة جديدة في وسطها */
      if (picked.some(function (s) { return idKey(s.id) === idKey(result.picked.id); })) {
        history = history.concat([result.picked.id]);
        continue;
      }
      picked.push(result.picked);
      history = result.history;
      lastId = result.picked.id;
      counts[idKey(result.picked.id)] = countOf(counts, result.picked) + 1;
    }
    return { picked: picked, history: history, newCycle: newCycle };
  }

  /* تخطّي/حذف واحد من سجل الجولة: يعود للاحتمال دون أي تسجيل. */
  function removeFromHistory(historyIds, studentId) {
    return (historyIds || []).filter(function (id) { return idKey(id) !== idKey(studentId); });
  }

  /* فرق مخبر متوازنة بالجنس والنتائج: داخل كل جنس ترتيب بالعلامة
     تنازليًا وتوزيع ثعباني على الفرق، فتتقارب أعداد الجنسين ومجاميع
     النتائج بين الفرق. شروط تفويج المخبر في مخطط الجلوس لا تُمس؛
     هذه فرق عمل من المختارين أو القسم، لا توزيع أجهزة. */
  function makeTeams(students, teamCount, gradeOf) {
    var list = (students || []).slice();
    var count = Math.max(1, Math.min(Math.round(Number(teamCount)) || 2, Math.max(1, list.length)));
    var grade = typeof gradeOf === 'function' ? gradeOf : function () { return 0; };
    var teams = Array.from({ length: count }, function () { return []; });
    var byGender = { male: [], female: [], unknown: [] };
    list.forEach(function (s) { byGender[normalizedGender(s)].push(s); });
    var offset = 0;
    ['male', 'female', 'unknown'].forEach(function (key) {
      var sorted = byGender[key].slice().sort(function (a, b) {
        return (Number(grade(b)) || 0) - (Number(grade(a)) || 0) ||
          String(a.name || '').localeCompare(String(b.name || ''), 'ar');
      });
      sorted.forEach(function (s, i) {
        /* الثعبان يستمر من جنس لآخر ولا يبدأ من جديد، فلا تتكدس
           أعلى النتائج من الجنسين في الفرق نفسها. */
        var seq = offset + i;
        var round = Math.floor(seq / count);
        var pos = seq % count;
        var teamIndex = round % 2 === 0 ? pos : count - 1 - pos;
        teams[teamIndex].push(s);
      });
      offset += sorted.length;
    });
    return teams;
  }

  /* سحب رقم تمرين/جهاز بين 1 والحد الأعلى، دون تكرار آخر رقم إن أمكن. */
  function drawNumber(max, lastNumber, randomValue) {
    var limit = Math.max(1, Math.round(Number(max)) || 1);
    var candidates = [];
    for (var n = 1; n <= limit; n++) if (limit === 1 || n !== Number(lastNumber)) candidates.push(n);
    return candidates[pickIndex(candidates.length, randomValue)];
  }

  /* قيمة توازن عند غياب العلامة الرقمية (سنة أولى وصفية):
     أ=4 ب=3 ج=2 د=1، وبلا تقدير صفر فيعمل الترتيب الأبجدي
     داخل كل جنس في balancedSplit/makeTeams كما هو. */
  function descriptiveBalanceValue(grade) {
    return { 'أ': 4, 'ب': 3, 'ج': 2, 'د': 1 }[String(grade || '').trim()] || 0;
  }

  global.TeacherAssistantRandomDraw = {
    descriptiveBalanceValue: descriptiveBalanceValue,
    participationCounts: participationCounts,
    leastFirstCandidates: leastFirstCandidates,
    drawPickFair: drawPickFair,
    drawMany: drawMany,
    removeFromHistory: removeFromHistory,
    makeTeams: makeTeams,
    drawNumber: drawNumber,
  };
})(typeof window !== 'undefined' ? window : globalThis);
