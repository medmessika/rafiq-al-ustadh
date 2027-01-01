/* رفيق الأستاذ — مخطط الجلوس (الجولة د، 1.6.83).
   دوال نقية: حفظ المخطط لكل قسم، التوزيع مع التثبيت والتعطيل،
   التوازن بين الجنسين والنتائج، والتبديل اليدوي.
   شروط التفويج داخل المخبر كما في التطبيق السابق تمامًا:
   تلميذ واحد على كل جهاز أولًا، ثم ثنائيات من الجنس نفسه عند
   الإمكان. القاعة العادية: ثنائيات من الجنس نفسه. */
(function (global) {
  'use strict';

  function clone(v) { return v === undefined ? undefined : JSON.parse(JSON.stringify(v)); }
  function isObj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function idKey(v) { return String(v); }

  function normalizedGender(student) {
    var value = String((student && student.gender) || '').trim().toLowerCase();
    if (['ذكر', 'ذكور', 'male', 'm', 'boy'].indexOf(value) >= 0) return 'male';
    if (['أنثى', 'انثى', 'إناث', 'اناث', 'female', 'f', 'girl'].indexOf(value) >= 0) return 'female';
    return 'unknown';
  }

  function shuffle(list, seed) {
    var arr = list.slice(), value = (Number(seed) || 1) + 1;
    for (var i = arr.length - 1; i > 0; i--) {
      value = (value * 9301 + 49297) % 233280;
      var j = Math.floor((value / 233280) * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function alphaSort(list) {
    return list.slice().sort(function (a, b) {
      return String(a.name || '').localeCompare(String(b.name || ''), 'ar');
    });
  }

  function clampCount(value, min, max, fallback) {
    var n = Math.round(Number(value));
    if (!Number.isFinite(n)) n = fallback;
    return Math.max(min, Math.min(max, n));
  }

  /* مخطط محفوظ لقسم واحد؛ الغياب/الفساد يرجع لقيم افتراضية آمنة. */
  function normalizeSaved(raw, defaults) {
    var d = defaults || {};
    var s = isObj(raw) ? raw : {};
    function idList(v) {
      return Array.isArray(v) ? v.filter(function (x) { return x !== null && x !== undefined && x !== ''; }) : [];
    }
    function desksMap(v) {
      var out = {};
      if (isObj(v)) Object.keys(v).forEach(function (k) {
        if (Array.isArray(v[k])) out[k] = v[k].map(function (desk) { return idList(desk); });
      });
      return out;
    }
    function idsMap(v) {
      var out = {};
      if (isObj(v)) Object.keys(v).forEach(function (k) { out[k] = idList(v[k]); });
      return out;
    }
    return {
      /* الابتدائي قاعة عادية فقط: لا مخبر ولو حُفظ مخطط قديم
         بمخبر؛ الثنائيات/المجموعات على الطاولات كما هي. */
      roomType: d.stage === 'primary' ? 'standard'
        : (s.roomType === 'lab' || s.roomType === 'standard' ? s.roomType
          : (d.roomType === 'lab' ? 'lab' : 'standard')),
      split: ['full', 'gender', 'mixed'].indexOf(s.split) >= 0 ? s.split : 'full',
      pcCount: clampCount(s.pcCount, 5, 30, 15),
      tableCount: clampCount(s.tableCount, 5, 40, 15),
      orderMode: s.orderMode === 'alpha' ? 'alpha' : 'shuffle',
      excludeAbsent: !!s.excludeAbsent,
      seed: Number(s.seed) || Number(d.seed) || 1,
      desksByPlan: desksMap(s.desksByPlan),
      overflowByPlan: idsMap(s.overflowByPlan),
      pinned: idList(s.pinned),
      disabledLab: idList(s.disabledLab).map(Number),
      disabledStandard: idList(s.disabledStandard).map(Number),
      updatedAt: s.updatedAt || null
    };
  }

  function normalizeAll(raw, defaults) {
    var out = {};
    if (isObj(raw)) Object.keys(raw).forEach(function (k) { out[k] = normalizeSaved(raw[k], defaults); });
    return out;
  }

  function deskTotal(saved) {
    return saved.roomType === 'lab' ? saved.pcCount : saved.tableCount;
  }
  function disabledSet(saved) {
    var list = saved.roomType === 'lab' ? saved.disabledLab : saved.disabledStandard;
    var set = {};
    (list || []).forEach(function (i) { set[Number(i)] = true; });
    return set;
  }

  /* تقسيم الأفواج: كامل / ذكور وإناث / مختلطان متوازنان بالجنس والنتائج. */
  function splitRoster(roster, split, gradeOf, balancedSplit) {
    if (split === 'gender') {
      return [
        { key: 'male', label: 'الفوج 1 · الذكور', students: roster.filter(function (s) { return normalizedGender(s) === 'male'; }) },
        { key: 'female', label: 'الفوج 2 · الإناث', students: roster.filter(function (s) { return normalizedGender(s) === 'female'; }) },
        { key: 'unknown', label: 'بيانات الجنس غير مكتملة', students: roster.filter(function (s) { return normalizedGender(s) === 'unknown'; }) }
      ].filter(function (p) { return p.students.length; });
    }
    if (split === 'mixed' && typeof balancedSplit === 'function') {
      var parts = balancedSplit(roster, gradeOf);
      return [
        { key: 'g1', label: 'الفوج 1', students: parts[0] || [] },
        { key: 'g2', label: 'الفوج 2', students: parts[1] || [] }
      ].filter(function (p) { return p.students.length; });
    }
    return [{ key: 'full', label: 'القسم كامل', students: roster.slice() }];
  }

  function orderStudents(list, saved, offset) {
    return saved.orderMode === 'alpha' ? alphaSort(list) : shuffle(list, saved.seed + (offset || 0));
  }

  /* توزيع المخبر بشروطه السابقة: فردي على كل جهاز أولًا ثم ثنائيات
     من الجنس نفسه. المثبّتون يبقون في أجهزتهم، والمعطّلة لا يُجلس عليها. */
  function distributeLab(students, saved, pinnedDesks) {
    var total = deskTotal(saved), disabled = disabledSet(saved);
    var desks = [], i;
    for (i = 0; i < total; i++) desks.push([]);
    var placed = {};
    Object.keys(pinnedDesks || {}).forEach(function (idx) {
      var n = Number(idx);
      if (n >= 0 && n < total && !disabled[n]) {
        desks[n] = pinnedDesks[idx].slice(0, 2);
        desks[n].forEach(function (s) { placed[idKey(s.id)] = true; });
      }
    });
    var rest = students.filter(function (s) { return !placed[idKey(s.id)]; });
    var enabled = [];
    for (i = 0; i < total; i++) if (!disabled[i]) enabled.push(i);
    var overflow = [];
    var cursor = 0;
    enabled.forEach(function (idx) {
      if (!desks[idx].length && cursor < rest.length) desks[idx].push(rest[cursor++]);
    });
    rest.slice(cursor).forEach(function (student) {
      var target = -1;
      enabled.forEach(function (idx) {
        if (target < 0 && desks[idx].length === 1 && normalizedGender(desks[idx][0]) === normalizedGender(student)) target = idx;
      });
      if (target < 0) enabled.forEach(function (idx) { if (target < 0 && desks[idx].length === 1) target = idx; });
      if (target < 0) overflow.push(student); else desks[target].push(student);
    });
    return { desks: desks, overflow: overflow };
  }

  /* القاعة العادية: ثنائيات من الجنس نفسه، وترتيب الأزواج يُخلط عند
     إعادة التوزيع أو أبجدي عند اختياره. */
  function distributeTables(students, saved, pinnedDesks) {
    var total = deskTotal(saved), disabled = disabledSet(saved);
    var desks = [], i;
    for (i = 0; i < total; i++) desks.push([]);
    var placed = {};
    Object.keys(pinnedDesks || {}).forEach(function (idx) {
      var n = Number(idx);
      if (n >= 0 && n < total && !disabled[n]) {
        desks[n] = pinnedDesks[idx].slice(0, 2);
        desks[n].forEach(function (s) { placed[idKey(s.id)] = true; });
      }
    });
    var rest = students.filter(function (s) { return !placed[idKey(s.id)]; });
    var categories = { male: [], female: [], unknown: [] };
    rest.forEach(function (s) { categories[normalizedGender(s)].push(s); });
    var pairUnits = [];
    ['male', 'female', 'unknown'].forEach(function (key, ci) {
      var list = orderStudents(categories[key], saved, 61 + ci * 11);
      while (list.length >= 2) pairUnits.push([list.shift(), list.shift()]);
      if (list.length) pairUnits.push([list.shift()]);
    });
    if (saved.orderMode !== 'alpha') pairUnits = shuffle(pairUnits, saved.seed + 97);
    var overflow = [], unitIndex = 0;
    for (i = 0; i < total && unitIndex < pairUnits.length; i++) {
      if (disabled[i] || desks[i].length) continue;
      desks[i] = pairUnits[unitIndex++].slice();
    }
    pairUnits.slice(unitIndex).forEach(function (unit) { overflow.push.apply(overflow, unit); });
    return { desks: desks, overflow: overflow };
  }

  /* أماكن المثبّتين من التوزيع المحفوظ السابق (مكتبهم الحالي كما هو). */
  function pinnedDesksFor(saved, planKey, byId) {
    var out = {}, pinned = {};
    (saved.pinned || []).forEach(function (id) { pinned[idKey(id)] = true; });
    ((saved.desksByPlan || {})[planKey] || []).forEach(function (desk, idx) {
      var kept = (desk || []).map(function (id) { return byId[idKey(id)]; }).filter(Boolean);
      if (kept.some(function (s) { return pinned[idKey(s.id)]; })) out[idx] = kept;
    });
    return out;
  }

  /* بناء خطط العرض: من المحفوظ إن وجد (مع مصالحة الجدد/المحذوفين/
     الغائبين/المعطّلة إلى الفائضين)، وإلا توزيع جديد حتمي بالبذرة. */
  function buildPlans(roster, saved, options) {
    var opts = options || {};
    var absent = {};
    (opts.absentIds || []).forEach(function (id) { absent[idKey(id)] = true; });
    var excluded = saved.excludeAbsent
      ? roster.filter(function (s) { return absent[idKey(s.id)]; }) : [];
    var active = saved.excludeAbsent
      ? roster.filter(function (s) { return !absent[idKey(s.id)]; }) : roster.slice();
    var byId = {};
    active.forEach(function (s) { byId[idKey(s.id)] = s; });
    var disabled = disabledSet(saved);
    var plans = splitRoster(active, saved.split, opts.gradeOf, opts.balancedSplit).map(function (plan, pi) {
      var planIds = {};
      plan.students.forEach(function (s) { planIds[idKey(s.id)] = true; });
      var savedDesks = (saved.desksByPlan || {})[plan.key];
      var desks, overflow;
      if (!opts.redistribute && Array.isArray(savedDesks) && savedDesks.length) {
        var seen = {};
        desks = [];
        for (var i = 0; i < deskTotal(saved); i++) {
          var desk = (savedDesks[i] || []).map(function (id) { return byId[idKey(id)]; })
            .filter(function (s) { return s && planIds[idKey(s.id)] && !seen[idKey(s.id)]; });
          desk.forEach(function (s) { seen[idKey(s.id)] = true; });
          desks.push(disabled[i] ? [] : desk.slice(0, 2));
          if (disabled[i]) desk.forEach(function (s) { delete seen[idKey(s.id)]; });
          desk.slice(2).forEach(function (s) { delete seen[idKey(s.id)]; });
        }
        overflow = plan.students.filter(function (s) { return !seen[idKey(s.id)]; });
        var savedOverflow = ((saved.overflowByPlan || {})[plan.key] || [])
          .map(function (id) { return byId[idKey(id)]; })
          .filter(function (s) { return s && planIds[idKey(s.id)]; });
        var ordered = savedOverflow.concat(overflow.filter(function (s) {
          return savedOverflow.indexOf(s) < 0;
        }));
        overflow = ordered;
      } else {
        var orderedStudents = orderStudents(plan.students, saved, pi * 13 + 7);
        var dist = saved.roomType === 'lab'
          ? distributeLab(orderedStudents, saved, pinnedDesksFor(saved, plan.key, byId))
          : distributeTables(plan.students, saved, pinnedDesksFor(saved, plan.key, byId));
        desks = dist.desks; overflow = dist.overflow;
      }
      return {
        key: plan.key, label: plan.label, students: plan.students,
        desks: desks, overflow: overflow,
        maleCount: plan.students.filter(function (s) { return normalizedGender(s) === 'male'; }).length,
        femaleCount: plan.students.filter(function (s) { return normalizedGender(s) === 'female'; }).length
      };
    });
    return { plans: plans, excludedAbsent: excluded };
  }

  /* تحويل خطط العرض إلى صيغة الحفظ (معرفات فقط). */
  function plansToSaved(plans) {
    var desksByPlan = {}, overflowByPlan = {};
    (plans || []).forEach(function (plan) {
      desksByPlan[plan.key] = plan.desks.map(function (desk) {
        return desk.map(function (s) { return s.id; });
      });
      overflowByPlan[plan.key] = plan.overflow.map(function (s) { return s.id; });
    });
    return { desksByPlan: desksByPlan, overflowByPlan: overflowByPlan };
  }

  /* تبديل تلميذين في التوزيع المحفوظ (مكتب/فائض، داخل الفوج نفسه أو عبره). */
  function swapStudents(saved, firstId, secondId) {
    var next = clone(saved);
    function locate(id) {
      var found = null;
      Object.keys(next.desksByPlan || {}).forEach(function (key) {
        (next.desksByPlan[key] || []).forEach(function (desk, di) {
          desk.forEach(function (x, si) {
            if (idKey(x) === idKey(id)) found = { kind: 'desk', key: key, desk: di, slot: si };
          });
        });
        (next.overflowByPlan[key] || []).forEach(function (x, si) {
          if (idKey(x) === idKey(id)) found = { kind: 'overflow', key: key, slot: si };
        });
      });
      return found;
    }
    var a = locate(firstId), b = locate(secondId);
    if (!a || !b) return null;
    function setAt(loc, id) {
      if (loc.kind === 'desk') next.desksByPlan[loc.key][loc.desk][loc.slot] = id;
      else next.overflowByPlan[loc.key][loc.slot] = id;
    }
    setAt(a, secondId); setAt(b, firstId);
    return next;
  }

  function togglePinned(saved, studentId) {
    var next = clone(saved);
    var list = (next.pinned || []).filter(function (id) { return idKey(id) !== idKey(studentId); });
    if (list.length === (next.pinned || []).length) list.push(studentId);
    next.pinned = list;
    return next;
  }

  /* تعطيل/تفعيل جهاز أو طاولة؛ عند التعطيل ينتقل جالسوها للفائضين. */
  function toggleDisabled(saved, planKey, deskIndex) {
    var next = clone(saved);
    var field = next.roomType === 'lab' ? 'disabledLab' : 'disabledStandard';
    var list = (next[field] || []).map(Number);
    var at = list.indexOf(Number(deskIndex));
    if (at >= 0) list.splice(at, 1);
    else {
      list.push(Number(deskIndex));
      var desk = ((next.desksByPlan || {})[planKey] || [])[deskIndex] || [];
      if (desk.length) {
        next.desksByPlan[planKey][deskIndex] = [];
        next.overflowByPlan[planKey] = (next.overflowByPlan[planKey] || []).concat(desk);
      }
    }
    next[field] = list;
    return next;
  }

  global.TeacherAssistantSeating = {
    normalizedGender: normalizedGender,
    shuffle: shuffle,
    alphaSort: alphaSort,
    normalizeSaved: normalizeSaved,
    normalizeAll: normalizeAll,
    deskTotal: deskTotal,
    disabledSet: disabledSet,
    splitRoster: splitRoster,
    distributeLab: distributeLab,
    distributeTables: distributeTables,
    buildPlans: buildPlans,
    plansToSaved: plansToSaved,
    swapStudents: swapStudents,
    togglePinned: togglePinned,
    toggleDisabled: toggleDisabled
  };
})(typeof window !== 'undefined' ? window : globalThis);
