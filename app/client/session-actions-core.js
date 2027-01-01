/* رفيق الأستاذ — منطق إجراءات الحصة القابلة للتخصيص.
   دوال نقية: تطبيع القائمة، الإضافة/الحذف/الترتيب/الاستعادة،
   وحساب أثر السجلات مع حماية السجلات القديمة من أي تعديل لاحق. */
(function (global) {
  'use strict';

  var DEFAULT_ACTIONS = [
    { type: 'absence', label: 'غياب', icon: '✕', color: '#dc2626', points: -2 },
    { type: 'late', label: 'تأخر', icon: '◷', color: '#d97706', points: -0.5 },
    { type: 'notebook', label: 'كراس', icon: '▤', color: '#7c3aed', points: -0.25 },
    { type: 'behavior', label: 'سلوك', icon: '⚠', color: '#ea580c', points: -1 },
    { type: 'participation', label: 'مشاركة', icon: '★', color: '#059669', points: 1 },
    { type: 'escape', label: 'هروب', icon: '↗', color: '#be123c', points: -1 }
  ];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function cleanPoints(value, fallback) {
    var number = Number(value);
    if (!isFinite(number)) number = Number(fallback);
    if (!isFinite(number)) number = 0;
    number = Math.max(-20, Math.min(20, number));
    return Math.round(number * 4) / 4;
  }

  function cleanColor(value, fallback) {
    var color = String(value || '').trim();
    return /^#[0-9a-f]{6}$/i.test(color) ? color.toLowerCase() : (fallback || '#0f766e');
  }

  function defaultActions(rules) {
    return DEFAULT_ACTIONS.map(function (action) {
      var copy = clone(action);
      if (rules && rules[action.type] !== undefined) {
        copy.points = cleanPoints(rules[action.type], action.points);
      }
      copy.custom = false;
      copy.customLabel = false;
      return copy;
    });
  }

  function normalizeActions(input, rules) {
    if (!Array.isArray(input) || !input.length) return defaultActions(rules);
    var defaultsByType = {};
    DEFAULT_ACTIONS.forEach(function (action) { defaultsByType[action.type] = action; });
    var seen = {};
    var normalized = [];
    input.forEach(function (item) {
      if (!item || typeof item !== 'object') return;
      var type = String(item.type || '').trim();
      var label = String(item.label || '').trim().slice(0, 40);
      if (!type || !label || seen[type]) return;
      seen[type] = true;
      var base = defaultsByType[type];
      normalized.push({
        type: type,
        label: label,
        icon: String(item.icon || (base && base.icon) || '•').trim().slice(0, 4) || '•',
        color: cleanColor(item.color, base && base.color),
        points: cleanPoints(item.points, base ? base.points : 0),
        custom: !base,
        customLabel: !base || label !== base.label
      });
    });
    if (!normalized.length) return defaultActions(rules);
    /* الغياب إجراء أساسي: منطق إيقاف بقية العمليات وتبرير الغياب
       يعتمد عليه، لذا لا يُحذف من القائمة وإن غاب من بيانات قديمة يُعاد. */
    if (!seen.absence) normalized.unshift(defaultActions(rules)[0]);
    return normalized;
  }

  function createAction(input, existing) {
    var label = String(input && input.label || '').trim().slice(0, 40);
    if (!label) return null;
    var used = {};
    (existing || []).forEach(function (action) { used[action.type] = true; });
    var type = String(input.type || '').trim();
    if (!type || used[type]) {
      type = 'custom-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      while (used[type]) type += 'x';
    }
    return {
      type: type,
      label: label,
      icon: String(input.icon || '•').trim().slice(0, 4) || '•',
      color: cleanColor(input.color),
      points: cleanPoints(input.points, 0),
      custom: true,
      customLabel: true
    };
  }

  function addAction(actions, input) {
    var list = normalizeActions(actions);
    var created = createAction(input, list);
    return created ? list.concat(created) : list;
  }

  function removeAction(actions, type) {
    var list = normalizeActions(actions);
    if (type === 'absence') return list;
    return list.filter(function (action) { return action.type !== type; });
  }

  function moveAction(actions, type, direction) {
    var list = normalizeActions(actions);
    var index = list.findIndex(function (action) { return action.type === type; });
    var target = index + (direction < 0 ? -1 : 1);
    if (index < 0 || target < 0 || target >= list.length) return list;
    var moved = list.splice(index, 1)[0];
    list.splice(target, 0, moved);
    return list;
  }

  function restoreDefaultActions() {
    return defaultActions(null);
  }

  /* أثر سجل واحد:
     - السجلات الجديدة تحمل points محفوظة لحظة التسجيل، فلا تتأثر
       بتعديل الإجراء أو حذفه لاحقًا.
     - السجلات القديمة بلا points تبقى على settings.rules كما كانت
       قبل التخصيص، ولا نستبدلها بقيمة الإجراء الحالية. */
  function pointsForLog(log, actions, rules) {
    if (!log || log.justified) return 0;
    if (log.points !== undefined && log.points !== null && log.points !== '' && isFinite(Number(log.points))) {
      return Number(log.points);
    }
    if (rules && rules[log.type] !== undefined && isFinite(Number(rules[log.type]))) {
      return Number(rules[log.type]);
    }
    var action = normalizeActions(actions, rules).find(function (item) { return item.type === log.type; });
    return action ? Number(action.points) || 0 : 0;
  }

  /* مجموع نقاط المتابعة لمادة واحدة (الجولة ج): السجل الموسوم
     بمادة أخرى لا يدخل، والقديم بلا وسم للمادة الافتراضية.
     بلا subjectKey يبقى المجموع الكلي كما كان. */
  function scoreTotals(behaviorLogs, studentNotes, actions, rules, subjectKey, defaultKey) {
    var totals = {};
    function belongs(record) {
      if (!subjectKey) return true;
      return ((record && record.subjectKey) || defaultKey || '') === subjectKey;
    }
    (behaviorLogs || []).forEach(function (log) {
      if (!belongs(log)) return;
      var points = pointsForLog(log, actions, rules);
      if (points) totals[log.studentId] = (totals[log.studentId] || 0) + points;
    });
    (studentNotes || []).forEach(function (note) {
      if (!belongs(note)) return;
      var points = Number(note && note.points) || 0;
      if (points) totals[note.studentId] = (totals[note.studentId] || 0) + points;
    });
    return totals;
  }

  global.TeacherAssistantSessionActions = {
    DEFAULT_ACTIONS: clone(DEFAULT_ACTIONS),
    defaultActions: defaultActions,
    normalizeActions: normalizeActions,
    createAction: createAction,
    addAction: addAction,
    removeAction: removeAction,
    moveAction: moveAction,
    restoreDefaultActions: restoreDefaultActions,
    pointsForLog: pointsForLog,
    scoreTotals: scoreTotals
  };
})(typeof window !== 'undefined' ? window : globalThis);
