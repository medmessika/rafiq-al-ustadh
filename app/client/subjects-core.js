/* رفيق الأستاذ — ملفات مواد الأستاذ (مرحلة كل المواد، الجولات أ–د).
   منطق نقي: ملف لكل مادة يدرّسها الأستاذ (اسم، طور، مكونات
   تطبيقي/شفهي مستقلين)، مادة نشطة واحدة، ترحيل آمن لمرة واحدة،
   وطبقة وصول واحدة لعلامات كل مادة marksFor/setMark.
   الحقول القديمة على سجل التلميذ مرآة المادة الأولى (الافتراضية)
   فقط؛ علامات بقية المواد في marks[subjectKey] وحدها ولا تلمس
   المرآة. سجلات التتبع والملاحظات موسومة بالمادة عند التسجيل،
   والقديمة بلا وسم تُنسب للمادة الافتراضية. */
(function (global) {
  'use strict';

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  /* تطبيع اسم المادة للمطابقة فقط، لا يغيّر الاسم المدخل المعروض. */
  function normalizeSubjectName(value) {
    var text = String(value || '').trim().replace(/\s+/g, ' ');
    if (text === 'الإعلام الآلي' || text === 'الاعلام الالي') return 'المعلوماتية';
    /* صيغة رقمنة المتوسط المختصرة في سطر الوصف (ملف حقيقي 1.6.94). */
    if (text === 'ع الطبيعة و الحياة' || text === 'ع الطبيعة والحياة' ||
        text === 'العلوم الطبيعية' || text === 'علوم الطبيعة') return 'علوم الطبيعة والحياة';
    if (text === 'التربية الفنية') return 'التربية التشكيلية';
    return text;
  }

  function foldName(value) {
    return normalizeSubjectName(value)
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[ً-ٰٟ]/g, '').toLowerCase();
  }

  /* طور واحد لكل أستاذ (قرار 2026-12-30): لا يدرّس طورين،
     ومواده كلها داخل طوره. طور المادة النشطة مصدر الحقيقة. */
  function normalizeStage(value) {
    var text = String(value || '').trim().toLowerCase()
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
    if (text === 'primary' || /ابتدايي|ابتدائي|primaire|primary/.test(text)) return 'primary';
    if (text === 'middle' || /متوسط|moyen|middle/.test(text)) return 'middle';
    if (text === 'high' || /ثانوي|secondaire|secondary|high/.test(text)) return 'high';
    return '';
  }

  function subjectKey(stage, name) {
    return (normalizeStage(stage) || 'middle') + '|' + foldName(name);
  }

  /* اسم القسم كما أُدخل مع عزل الاتجاه، لكل طور؛ اختصارات
     الثانوي القائمة تبقى في الواجهة ولا تُفرض على غيره. */
  function classDisplayName(name, stage) {
    var text = String(name == null ? '' : name).trim();
    void normalizeStage(stage);
    return text ? '\u2067' + text + '\u2069' : text;
  }


  /* --- التعليم المتوسط (جولة الأطوار ب، 1.6.92) ---
     معدل المادة رسميًا: [(تقويم النشاطات + الفرض) ÷ 2 + الاختبار × 2] ÷ 3.
     التطبيقي/الشفهي عند تفعيلهما في مادة ما جزء من تقويم النشاطات
     نفسه (عمود واحد في الرقمنة)، فيُدمجان في مكوّن المستمر بمتوسط
     موزون بأوزانهما، ولا يوسّعان المقام كما في الثانوي.
     مواد المستمر فقط بلا فرض ولا اختبار: التشكيلية والموسيقية والبدنية.
     معاملات المواد بالمستوى افتراضية قابلة للتعديل في الإعدادات
     (جدول مراسلة معاملات المتوسط 2026-2027؛ الإنجليزية 3 في الرابعة). */
  var MIDDLE_COEFFICIENTS = {
    'اللغة العربية': [2, 3, 3, 5],
    'التربية الإسلامية': [1, 1, 1, 2],
    'التربية المدنية': [1, 1, 1, 1],
    'التاريخ والجغرافيا': [2, 2, 2, 3],
    'الرياضيات': [2, 3, 3, 4],
    'علوم الطبيعة والحياة': [1, 2, 2, 2],
    'العلوم الفيزيائية والتكنولوجيا': [1, 2, 2, 2],
    'اللغة الفرنسية': [1, 2, 2, 3],
    'اللغة الإنجليزية': [1, 2, 2, 3],
    'اللغة الأمازيغية': [2, 2, 2, 2],
    'المعلوماتية': [1, 1, 1, 1],
    'التربية التشكيلية': [1, 1, 1, 1],
    'التربية الموسيقية': [1, 1, 1, 1],
    'التربية البدنية والرياضية': [1, 1, 1, 1]
  };
  var MIDDLE_CONTINUOUS_ONLY = ['التربية التشكيلية', 'التربية الموسيقية',
    'التربية الفنية', 'التربية البدنية والرياضية'];

  function middleCoefficient(subject, level) {
    var table = MIDDLE_COEFFICIENTS[normalizeSubjectName(subject)];
    if (!table) return null;
    var index = Math.round(Number(level)) - 1;
    if (index < 0 || index > 3) index = 0;
    return table[index];
  }

  function isMiddleContinuousOnly(subject) {
    return MIDDLE_CONTINUOUS_ONLY.indexOf(normalizeSubjectName(subject)) !== -1;
  }

  /* مستوى المتوسط 1-4 من اسم قسم كما يكتبه الأستاذ أو الرقمنة:
     «1 متوسط 3»، «أولى متوسط 1»، «3AM». غير ذلك null. */
  function middleLevelFromClassName(name) {
    var text = String(name == null ? '' : name).trim()
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
    var words = { 'اولي': 1, 'الاولي': 1, 'اول': 1, 'ثانيه': 2, 'الثانيه': 2, 'ثاني': 2,
      'ثالثه': 3, 'الثالثه': 3, 'ثالث': 3, 'رابعه': 4, 'الرابعه': 4, 'رابع': 4 };
    var tokens = text.split(/\s+/).filter(Boolean);
    for (var i = 0; i < tokens.length; i++) if (words[tokens[i]]) return words[tokens[i]];
    var am = text.match(/([1-4])\s*(?:am|متوسط)/i);
    if (am) return Number(am[1]);
    return null;
  }

  /* رمز قسم الرقمنة المتوسط: 2 ثم المستوى 1-4 ثم رقم الفوج،
     مثال 2100003 ← «1 متوسط 3». غير المتوسط يرجع null ولا يتغير. */
  function middleClassNameFromCode(code) {
    var match = String(code == null ? '' : code).trim().match(/^2([1-4])0*(\d+)$/);
    if (!match) return null;
    return match[1] + ' متوسط ' + Number(match[2]);
  }

  function presentValue(value) {
    if (value === null || value === undefined || value === '') return null;
    var n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  /* معدل مادة المتوسط. marks={continuous,practical,oral,test,exam}
     وrule أوزان قابلة للتعديل (افتراضيًا 1/1/1/1/2 فيعطي الصيغة
     الرسمية تمامًا). الفرض/الاختبار الغائبان يُحسبان صفرًا كما في
     عرض المعدل الحالي، إلا إن طلب requireAll فيرجع null عند النقص
     (إحصاءات الرقمنة). المستمر فقط: test/exam بوزن 0. */
  function middleSubjectAverage(marks, rule, requireAll) {
    var r = rule || {};
    var weight = function (key, fallback) {
      var w = Number(r[key]);
      return Number.isFinite(w) && w >= 0 ? w : fallback;
    };
    var continuousParts = [];
    [['continuous', weight('continuous', 1)], ['practical', weight('practical', 1)],
     ['oral', weight('oral', 1)]].forEach(function (pair) {
      var value = presentValue(marks && marks[pair[0]]);
      if (pair[1] > 0 && value !== null) continuousParts.push([value, pair[1]]);
      else if (requireAll && pair[1] > 0 && pair[0] !== 'continuous' &&
               r['require' + pair[0].charAt(0).toUpperCase() + pair[0].slice(1)] && value === null) {
        continuousParts.push(null);
      }
    });
    if (continuousParts.indexOf(null) !== -1) return null;
    var continuousValue = presentValue(marks && marks.continuous);
    if (requireAll && continuousValue === null) return null;
    var effContinuous = continuousParts.length
      ? continuousParts.reduce(function (sum, p) { return sum + p[0] * p[1]; }, 0) /
        continuousParts.reduce(function (sum, p) { return sum + p[1]; }, 0)
      : 0;
    var testWeight = weight('test', 1), examWeight = weight('exam', 2);
    if (testWeight <= 0 && examWeight <= 0) return effContinuous;
    var testValue = presentValue(marks && marks.test);
    var examValue = presentValue(marks && marks.exam);
    if (requireAll && ((testWeight > 0 && testValue === null) ||
                       (examWeight > 0 && examValue === null))) return null;
    var continuousWeight = weight('continuous', 1);
    var partDenominator = continuousWeight + testWeight;
    var continuousPart = partDenominator > 0
      ? (effContinuous * continuousWeight + (testValue || 0) * testWeight) / partDenominator
      : effContinuous;
    return (continuousPart + (examValue || 0) * examWeight) / (1 + examWeight);
  }


  /* --- التعليم الابتدائي (جولة الأطوار ج، 1.6.95) ---
     العلامة من 10 وبلا معاملات. اللغات والرياضيات:
     (التقويم المستمر + الاختبار) ÷ 2، وبقية المواد علامة
     الاختبار وحدها، والتشكيلية والموسيقية والبدنية تقويم
     مستمر فقط. الأوزان قابلة للتعديل في قواعد الحساب.
     السنة الأولى وصفية: أ تحكم أقصى، ب مقبول، ج جزئي، د أدنى. */
  var PRIMARY_SUBJECTS = ['اللغة العربية','الرياضيات','التربية الإسلامية','التربية المدنية',
    'التربية العلمية والتكنولوجية','التاريخ والجغرافيا','اللغة الفرنسية','اللغة الإنجليزية',
    'اللغة الأمازيغية','التربية التشكيلية','التربية الموسيقية','التربية البدنية والرياضية'];
  var PRIMARY_CONTINUOUS_SUBJECTS = ['اللغة العربية','اللغة الفرنسية','اللغة الإنجليزية','اللغة الأمازيغية','الرياضيات'];
  var PRIMARY_CONTINUOUS_ONLY = ['التربية التشكيلية','التربية الموسيقية','التربية البدنية والرياضية'];
  var PRIMARY_YEAR1_SUBJECTS = ['اللغة العربية','الرياضيات','التربية الإسلامية','التربية الموسيقية','التربية التشكيلية','التربية البدنية والرياضية'];
  var DESCRIPTIVE_GRADES = [
    { key:'أ', label:'تحكم أقصى' }, { key:'ب', label:'تحكم مقبول' },
    { key:'ج', label:'تحكم جزئي' }, { key:'د', label:'تحكم أدنى' }
  ];
  var PRIMARY_MASTERY_TEMPLATES = {
    'اللغة العربية':'يدرك المعنى العام للخطاب، ويتواصل بتراكيب ومفردات قريبة من النسق اليومي، ويقرأ قراءة إجمالية، ويدرك حدود الكلمات، وينطق الأصوات والمقاطع الصوتية نطقًا صحيحًا، ويرسمها.',
    'الرياضيات':'يقرأ الأعداد الأصغر من 20 ويكتبها ويرتبها ويشكل مجموعات، ويميز العدد الزوجي والفردي، ويحدد المواقع، ويستعمل المرصوفة، ويقارن الأطوال، ويستخرج معلومات من جدول.',
    'التربية الإسلامية':'يستظهر سور الفاتحة والناس والإخلاص وحديث الصدق، ويوظف البسملة والحمدلة، ويبرز طاعة الوالدين في سلوكه اليومي.',
    'التربية الموسيقية':'يميز أصوات البيئة المحيطة به، ويحفظ المقطع الأول من النشيد الوطني.',
    'التربية التشكيلية':'يوظف أنواع الخطوط وخصائص الخامات وتقنيات تشكيلها وتزيينها.',
    'التربية البدنية والرياضية':'يتخذ وضعيات وهيئات طبيعية مرتبطة بمحيطه المباشر.'
  };
  function primarySubjectsForLevel(level){
    var n=Number(level)||1;
    return PRIMARY_SUBJECTS.filter(function(name){
      if(name==='التاريخ والجغرافيا') return n>=3;
      if(name==='اللغة الإنجليزية') return n>=3;
      if(name==='اللغة الفرنسية') return n>=4;
      if(name==='التربية المدنية'||name==='التربية العلمية والتكنولوجية') return n>=2;
      return true;
    });
  }
  function isPrimaryContinuousOnly(subject){return PRIMARY_CONTINUOUS_ONLY.indexOf(normalizeSubjectName(subject))!==-1;}
  function primaryHasContinuous(subject){return PRIMARY_CONTINUOUS_SUBJECTS.indexOf(normalizeSubjectName(subject))!==-1||isPrimaryContinuousOnly(subject);}
  function primaryLevelFromClassName(name){
    var text=String(name==null?'':name).trim().replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه');
    var words={'اولي':1,'الاولي':1,'اول':1,'ثانيه':2,'الثانيه':2,'ثاني':2,'ثالثه':3,'الثالثه':3,'ثالث':3,'رابعه':4,'الرابعه':4,'رابع':4,'خامسه':5,'الخامسه':5,'خامس':5};
    var tokens=text.split(/\s+/).filter(Boolean);
    for(var i=0;i<tokens.length;i++) if(words[tokens[i]]) return words[tokens[i]];
    var m=text.match(/([1-5])\s*(?:ap|ابتدائي)/i);
    return m?Number(m[1]):null;
  }
  function primaryClassNameFromCode(code){
    var m=String(code==null?'':code).trim().match(/^1([1-5])0*(\d+)$/);
    return m?m[1]+' ابتدائي '+Number(m[2]):null;
  }
  function primarySubjectAverage(marks,rule,subject,requireAll){
    var r=rule||{};
    var weight=function(k,f){var w=Number(r[k]);return Number.isFinite(w)&&w>=0?w:f;};
    var continuous=presentValue(marks&&marks.continuous);
    var exam=presentValue(marks&&marks.exam);
    var parts=[];
    if(primaryHasContinuous(subject)){
      if(requireAll&&continuous===null)return null;
      parts.push([continuous||0,weight('continuous',1)]);
    }
    if(!isPrimaryContinuousOnly(subject)){
      if(requireAll&&exam===null)return null;
      parts.push([exam||0,weight('exam',1)]);
    }
    var den=parts.reduce(function(a,p){return a+p[1];},0);
    if(!den)return 0;
    return parts.reduce(function(a,p){return a+p[0]*p[1];},0)/den;
  }
  function descriptiveGradeLabel(key){
    var found=DESCRIPTIVE_GRADES.find(function(g){return g.key===key;});
    return found?found.label:'';
  }

  /* مكونات افتراضية حسب طبيعة المادة: تطبيقي لمواد المخبر،
     شفهي للمواد الأدبية واللغات، وكلاهما قابل للتعديل في الملف. */
  var PRACTICAL_SUBJECTS = ['المعلوماتية', 'العلوم الفيزيائية', 'العلوم الفيزيائية والتكنولوجيا',
    'علوم الطبيعة والحياة', 'التكنولوجيا', 'الهندسة الميكانيكية', 'الهندسة الكهربائية',
    'الهندسة المدنية', 'هندسة الطرائق', 'التربية العلمية والتكنولوجية', 'التربية البدنية والرياضية'];
  var ORAL_SUBJECTS = ['اللغة العربية', 'اللغة العربية وآدابها', 'اللغة الفرنسية', 'اللغة الإنجليزية',
    'اللغة الإسبانية', 'اللغة الألمانية', 'اللغة الأمازيغية', 'الفلسفة', 'التربية الإسلامية'];

  function defaultComponents(name) {
    var normalized = normalizeSubjectName(name);
    return {
      hasPractical: PRACTICAL_SUBJECTS.indexOf(normalized) !== -1,
      hasOral: ORAL_SUBJECTS.indexOf(normalized) !== -1
    };
  }

  function makeProfile(stage, name, components, custom) {
    var normalized = normalizeSubjectName(name);
    var defaults = defaultComponents(normalized);
    return {
      key: subjectKey(stage, normalized),
      name: normalized,
      stage: normalizeStage(stage) || 'middle',
      hasPractical: components && typeof components.hasPractical === 'boolean' ? components.hasPractical : defaults.hasPractical,
      hasOral: components && typeof components.hasOral === 'boolean' ? components.hasOral : defaults.hasOral,
      custom: Boolean(custom)
    };
  }

  /* تطبيع قائمة الملفات المحفوظة: حذف التالف والمكرر، وضمان
     مادة نشطة صالحة. لا يخترع ملفات إن لم توجد. */
  function normalizeProfiles(raw) {
    var profiles = [];
    var seen = {};
    var list = raw && Array.isArray(raw.profiles) ? raw.profiles : [];
    list.forEach(function (item) {
      if (!item || !String(item.name || '').trim()) return;
      var profile = makeProfile(item.stage, item.name, item, item.custom);
      if (seen[profile.key]) return;
      seen[profile.key] = true;
      profiles.push(profile);
    });
    var activeKey = raw && profiles.some(function (p) { return p.key === raw.activeKey; })
      ? raw.activeKey : (profiles[0] ? profiles[0].key : '');
    return {
      profiles: profiles,
      activeKey: activeKey,
      migratedAt: raw && raw.migratedAt ? String(raw.migratedAt) : null
    };
  }

  function activeProfile(state) {
    var normalized = normalizeProfiles(state);
    return normalized.profiles.find(function (p) { return p.key === normalized.activeKey; }) || null;
  }

  /* طور الأستاذ الثابت: طور مادته النشطة، وإلا أول مادة،
     وإلا الاحتياطي الممرر (ملف الأستاذ قبل الترحيل). */
  function userStage(state, fallback) {
    var active = activeProfile(state);
    if (active) return active.stage;
    var normalized = normalizeProfiles(state);
    if (normalized.profiles[0]) return normalized.profiles[0].stage;
    return normalizeStage(fallback) || '';
  }

  function activeStage(state, fallback) {
    return userStage(state, fallback) || 'middle';
  }

  /* بناء حالة الترحيل من المادة الواحدة القديمة. components هي
     settings.subject الحالية فتنتقل كما هي إلى ملف المادة. */
  function migrationState(stage, currentSubject, components, nowIso) {
    var name = normalizeSubjectName(currentSubject);
    if (!name) return { profiles: [], activeKey: '', migratedAt: null };
    var profile = makeProfile(stage, name, components, false);
    return { profiles: [profile], activeKey: profile.key, migratedAt: nowIso || new Date().toISOString() };
  }

  function needsMigration(raw, currentSubject) {
    return normalizeProfiles(raw).profiles.length === 0 && Boolean(normalizeSubjectName(currentSubject));
  }

  function addProfile(state, stage, name, custom) {
    var normalized = normalizeProfiles(state);
    var profile = makeProfile(stage, name, null, custom);
    if (!profile.name) return { state: normalized, profile: null, error: 'empty' };
    var existing = normalized.profiles.find(function (p) { return p.key === profile.key; });
    if (existing) return { state: normalized, profile: existing, error: 'exists' };
    var fixedStage = userStage(normalized, '');
    if (fixedStage && profile.stage !== fixedStage) {
      return { state: normalized, profile: null, error: 'stage-mismatch' };
    }
    normalized.profiles.push(profile);
    if (!normalized.activeKey) normalized.activeKey = profile.key;
    return { state: normalized, profile: profile, error: '' };
  }

  function removeProfile(state, key) {
    var normalized = normalizeProfiles(state);
    if (normalized.profiles.length <= 1) return { state: normalized, error: 'last' };
    normalized.profiles = normalized.profiles.filter(function (p) { return p.key !== key; });
    if (normalized.activeKey === key) normalized.activeKey = normalized.profiles[0].key;
    return { state: normalized, error: '' };
  }

  function setActive(state, key) {
    var normalized = normalizeProfiles(state);
    if (!normalized.profiles.some(function (p) { return p.key === key; })) return normalized;
    normalized.activeKey = key;
    return normalized;
  }

  /* مطابقة مادة حصة الجدول (نص حر) مع ملفات الأستاذ بالتطبيع. */
  function profileForSessionSubject(state, sessionSubject) {
    var wanted = foldName(sessionSubject);
    if (!wanted) return null;
    return normalizeProfiles(state).profiles.find(function (p) {
      return foldName(p.name) === wanted;
    }) || null;
  }

  /* أقسام كل مادة مستنتجة من حصص جدول التوقيت التي تحمل اسمها.
     الحصة بلا مادة تُنسب للمادة الوحيدة إن لم توجد غيرها. */
  function classIdsForProfile(state, profile, slots) {
    if (!profile) return [];
    var ids = [];
    var single = normalizeProfiles(state).profiles.length <= 1;
    (slots || []).forEach(function (slot) {
      if (!slot || !slot.groupId) return;
      var match = slot.subject ? foldName(slot.subject) === foldName(profile.name) : single;
      if (match && ids.indexOf(String(slot.groupId)) === -1) ids.push(String(slot.groupId));
    });
    return ids;
  }

  /* --- طبقة وصول العلامات ---
     marks[subjectKey] = {continuous, practical, oral, test, exam}
     الشفهي حقل مستقل في البنية من الآن، وحسابه في الجولة ب. */
  var MARK_FIELDS = ['continuousScore', 'practicalScore', 'testScore', 'examScore'];

  function legacyMarks(student) {
    return {
      continuous: student ? (student.continuousScore ?? null) : null,
      practical: student ? (student.practicalScore ?? null) : null,
      oral: student ? (student.oralScore ?? null) : null,
      test: student ? (student.testScore ?? null) : null,
      exam: student ? (student.examScore ?? null) : null
    };
  }

  function emptyMarks() {
    return { continuous: null, practical: null, oral: null, test: null, exam: null, descriptive: null };
  }

  function storedMarks(student, key) {
    var stored = student && key && student.marks ? student.marks[key] : null;
    if (!stored) return null;
    return {
      continuous: stored.continuous ?? null,
      practical: stored.practical ?? null,
      oral: stored.oral ?? null,
      test: stored.test ?? null,
      exam: stored.exam ?? null,
      descriptive: stored.descriptive ? clone(stored.descriptive) : null
    };
  }

  /* علامات مادة بعينها. المادة الافتراضية (الأولى) حقولها القديمة
     هي المرآة الموثوقة للمكونات الأربعة (تكتبها الرقمنة والإحصاءات
     حتى الجولة ج) والشفهي من marks؛ بقية المواد من marks وحدها،
     وغيابها يعني علامات فارغة لا علامات المادة الأولى. بلا مفتاح
     مادة (قبل الترحيل) تُقرأ الحقول القديمة كما كانت. */
  function marksFor(student, key, defaultKey) {
    if (!key) return legacyMarks(student);
    var stored = storedMarks(student, key);
    if (defaultKey && key === defaultKey) {
      var legacy = legacyMarks(student);
      legacy.oral = stored ? stored.oral : legacy.oral;
      legacy.descriptive = stored ? stored.descriptive : null;
      return legacy;
    }
    if (stored) return stored;
    if (!defaultKey && !(student && student.marks)) return legacyMarks(student);
    return emptyMarks();
  }

  var COMPONENT_TO_FIELD = {
    continuous: 'continuousScore', practical: 'practicalScore',
    oral: 'oralScore', test: 'testScore', exam: 'examScore'
  };

  /* كتابة علامة مكون واحد في مادة واحدة. المادة الافتراضية تُزامن
     مرآتها القديمة؛ غيرها لا يلمس الحقول القديمة أبدًا. */
  function setMark(student, key, component, value, defaultKey) {
    if (!student || !COMPONENT_TO_FIELD[component]) return student;
    var copy = clone(student);
    if (!key) {
      copy[COMPONENT_TO_FIELD[component]] = value === undefined ? null : value;
      return copy;
    }
    copy.marks = Object.assign({}, copy.marks || {});
    var current = storedMarks(copy, key) || marksFor(copy, key, defaultKey);
    current[component] = value === undefined ? null : value;
    copy.marks[key] = current;
    if (defaultKey && key === defaultKey) {
      copy[COMPONENT_TO_FIELD[component]] = current[component];
    }
    return copy;
  }

  function setDescriptive(student,key,descriptive){
    if(!student||!key)return student;
    var copy=clone(student);
    copy.marks=Object.assign({},copy.marks||{});
    var current=storedMarks(copy,key)||emptyMarks();
    current.descriptive=descriptive?clone(descriptive):null;
    copy.marks[key]=current;
    return copy;
  }

  /* صفر حقيقي للمكون المفعّل (تطبيقي للمخبر، شفهي للأدبية) في
     مادته وحدها لمن لا علامة له فيها؛ لا يمس مادة أخرى ولا علامة
     موجودة. */
  function applyComponentZeros(students, profile, defaultKey) {
    var changedIds = [];
    if (!profile || (!profile.hasPractical && !profile.hasOral)) {
      return { students: students || [], changedIds: changedIds };
    }
    var updated = (students || []).map(function (student) {
      var marks = marksFor(student, profile.key, defaultKey);
      var next = student;
      if (profile.hasPractical && (marks.practical === null || marks.practical === undefined || marks.practical === '')) {
        next = setMark(next, profile.key, 'practical', 0, defaultKey);
      }
      if (profile.hasOral && (marks.oral === null || marks.oral === undefined || marks.oral === '')) {
        next = setMark(next, profile.key, 'oral', 0, defaultKey);
      }
      if (next !== student) changedIds.push(student.id);
      return next;
    });
    return { students: updated, changedIds: changedIds };
  }

  function hasAnyMarks(student) {
    if (!student) return false;
    var legacy = legacyMarks(student);
    if (Object.keys(legacy).some(function (k) { return legacy[k] !== null && legacy[k] !== undefined && legacy[k] !== ''; })) return true;
    return Object.keys(student.marks || {}).some(function (key) {
      var stored = storedMarks(student, key);
      return stored && (stored.descriptive || Object.keys(stored).some(function (k) {
        return k!=='descriptive' && stored[k] !== null && stored[k] !== undefined && stored[k] !== '';
      }));
    });
  }

  /* تصفير علامات كل المواد (أرشفة فصل جديد بقرار المستخدم):
     marks كلها والحقول القديمة والشفهي، مع بقاء هوية التلميذ. */
  function clearAllMarks(student) {
    if (!student) return student;
    var copy = clone(student);
    MARK_FIELDS.concat(['oralScore']).forEach(function (field) { copy[field] = null; });
    if (copy.marks) {
      Object.keys(copy.marks).forEach(function (key) { copy.marks[key] = emptyMarks(); });
    }
    return copy;
  }

  /* دمج علامات مكررين: ملء الفراغات فقط، لكل مادة ومكون، دون
     طمس علامة موجودة في الأساسي. */
  function mergeMarks(primary, secondary, defaultKey) {
    if (!primary || !secondary) return primary;
    var next = clone(primary);
    var keys = {};
    Object.keys(next.marks || {}).forEach(function (k) { keys[k] = true; });
    Object.keys(secondary.marks || {}).forEach(function (k) { keys[k] = true; });
    if (defaultKey) keys[defaultKey] = true;
    Object.keys(keys).forEach(function (key) {
      var mine = marksFor(next, key, defaultKey);
      var theirs = marksFor(secondary, key, defaultKey);
      Object.keys(mine).forEach(function (component) {
        if ((mine[component] === null || mine[component] === undefined || mine[component] === '') &&
            theirs[component] !== null && theirs[component] !== undefined && theirs[component] !== '') {
          next = setMark(next, key, component, theirs[component], defaultKey);
        }
      });
    });
    Object.keys(keys).forEach(function(key){
      var mine=marksFor(next,key,defaultKey), theirs=marksFor(secondary,key,defaultKey);
      if(!mine.descriptive&&theirs.descriptive) next=setDescriptive(next,key,theirs.descriptive);
    });
    return next;
  }

  /* نسخ العلامات القديمة إلى marks[key] مرة واحدة دون مسّ الحقول
     القديمة (مرآة) ودون طمس علامات موجودة للمادة نفسها. */
  function migrateStudentMarks(student, key) {
    if (!student || !key) return { student: student, changed: false };
    if (student.marks && student.marks[key]) return { student: student, changed: false };
    var hasAny = MARK_FIELDS.some(function (field) {
      return student[field] !== null && student[field] !== undefined && student[field] !== '';
    });
    var copy = clone(student);
    copy.marks = Object.assign({}, copy.marks || {});
    copy.marks[key] = legacyMarks(student);
    return { student: copy, changed: true, hadMarks: hasAny };
  }


  /* --- وسم التتبع بالمادة (الجولة ج) ---
     كل سجل جديد يحمل subjectKey مادة الحصة/المادة النشطة؛ السجل
     القديم بلا وسم يُنسب للمادة الافتراضية (الأولى) كما كان. */
  function logSubjectKey(log, defaultKey) {
    return (log && log.subjectKey) || defaultKey || '';
  }

  function logBelongsToSubject(log, key, defaultKey) {
    if (!key) return true;
    return logSubjectKey(log, defaultKey) === key;
  }

  function logsForSubject(logs, key, defaultKey) {
    return (logs || []).filter(function (log) {
      return logBelongsToSubject(log, key, defaultKey);
    });
  }

  /* --- وسم سجل الحصة وبقية السجلات (الجولة د) ---
     السجل الجديد يحمل subjectKey واسم المادة كما هي؛ القديم بلا
     وسم يُنسب للمادة الافتراضية (الأولى) ولا يُنقل لغيرها. */
  function tagRecord(record, profile) {
    var copy = clone(record) || {};
    if (profile && profile.key) {
      copy.subjectKey = profile.key;
      copy.subjectName = profile.name || '';
    }
    return copy;
  }

  function recordSubjectKey(record, defaultKey) {
    return logSubjectKey(record, defaultKey);
  }

  function recordsForSubject(records, key, defaultKey) {
    return logsForSubject(records, key, defaultKey);
  }

  /* مطابقة مادة بطاقة مكتبة/تدرج (اسم نصي) مع ملف مادة. البطاقة
     بلا مادة تُنسب للمادة الافتراضية كما استُوردت قديمًا. */
  function subjectNameMatches(itemSubject, profile, defaultProfile) {
    if (!profile) return true;
    var name = foldName(itemSubject);
    if (!name) return Boolean(defaultProfile && profile.key === defaultProfile.key);
    return name === foldName(profile.name);
  }

  function filterBySubjectName(items, profile, defaultProfile, showAll) {
    if (showAll || !profile) return (items || []).slice();
    return (items || []).filter(function (item) {
      return subjectNameMatches(item && item.subject, profile, defaultProfile);
    });
  }

  /* اسم مختصر لخلية جدول التوقيت المطبوع: يُختصر دون ترجمة
     جزئية للاسم المدخل، ويبقى مفهومًا في الأبيض والأسود. */
  var SHORT_LABELS = {
    'المعلوماتية': 'معلوماتية', 'الرياضيات': 'رياضيات', 'القانون': 'قانون', 'الفلسفة': 'فلسفة', 'اللغة العربية وآدابها': 'عربية',
    'اللغة العربية': 'عربية', 'اللغة الفرنسية': 'فرنسية',
    'اللغة الإنجليزية': 'إنجليزية', 'اللغة الإسبانية': 'إسبانية',
    'اللغة الألمانية': 'ألمانية', 'اللغة الأمازيغية': 'أمازيغية',
    'التربية الإسلامية': 'إسلامية', 'التربية البدنية والرياضية': 'بدنية',
    'التربية الفنية': 'فنية', 'التربية الموسيقية': 'موسيقية',
    'التربية التشكيلية': 'تشكيلية', 'العلوم الفيزيائية': 'فيزياء',
    'علوم الطبيعة والحياة': 'علوم طبيعية', 'الاقتصاد والمناجمنت': 'اقتصاد',
    'التسيير المحاسبي والمالي': 'محاسبة', 'التاريخ والجغرافيا': 'تاريخ/جغرافيا',
    'الهندسة الميكانيكية': 'هـ.ميكانيك', 'الهندسة الكهربائية': 'هـ.كهرباء',
    'الهندسة المدنية': 'هـ.مدنية', 'هندسة الطرائق': 'هـ.طرائق'
  };

  function subjectShortLabel(name) {
    var normalized = normalizeSubjectName(name);
    if (!normalized) return '';
    if (SHORT_LABELS[normalized]) return SHORT_LABELS[normalized];
    return normalized.replace(/^اللغة\s+/, '').replace(/^التربية\s+/, '')
      .replace(/\s+وآدابها$/, '');
  }

  /* جزء اسم ملف من اسم المادة كما هو، بمسافات شرطات. */
  function subjectFilePart(name) {
    return normalizeSubjectName(name).replace(/[\\/:*?"<>|]+/g, ' ')
      .trim().replace(/\s+/g, '-');
  }

  global.TeacherAssistantSubjects = {
    normalizeSubjectName: normalizeSubjectName,
    foldName: foldName,
    subjectKey: subjectKey,
    defaultComponents: defaultComponents,
    makeProfile: makeProfile,
    normalizeProfiles: normalizeProfiles,
    activeProfile: activeProfile,
    normalizeStage: normalizeStage,
    userStage: userStage,
    activeStage: activeStage,
    classDisplayName: classDisplayName,
    MIDDLE_COEFFICIENTS: MIDDLE_COEFFICIENTS,
    middleCoefficient: middleCoefficient,
    isMiddleContinuousOnly: isMiddleContinuousOnly,
    middleLevelFromClassName: middleLevelFromClassName,
    middleClassNameFromCode: middleClassNameFromCode,
    middleSubjectAverage: middleSubjectAverage,
    PRIMARY_SUBJECTS: PRIMARY_SUBJECTS,
    PRIMARY_YEAR1_SUBJECTS: PRIMARY_YEAR1_SUBJECTS,
    DESCRIPTIVE_GRADES: DESCRIPTIVE_GRADES,
    PRIMARY_MASTERY_TEMPLATES: PRIMARY_MASTERY_TEMPLATES,
    primarySubjectsForLevel: primarySubjectsForLevel,
    isPrimaryContinuousOnly: isPrimaryContinuousOnly,
    primaryHasContinuous: primaryHasContinuous,
    primaryLevelFromClassName: primaryLevelFromClassName,
    primaryClassNameFromCode: primaryClassNameFromCode,
    primarySubjectAverage: primarySubjectAverage,
    descriptiveGradeLabel: descriptiveGradeLabel,
    setDescriptive: setDescriptive,
    migrationState: migrationState,
    needsMigration: needsMigration,
    addProfile: addProfile,
    removeProfile: removeProfile,
    setActive: setActive,
    profileForSessionSubject: profileForSessionSubject,
    classIdsForProfile: classIdsForProfile,
    marksFor: marksFor,
    setMark: setMark,
    applyComponentZeros: applyComponentZeros,
    hasAnyMarks: hasAnyMarks,
    clearAllMarks: clearAllMarks,
    mergeMarks: mergeMarks,
    emptyMarks: emptyMarks,
    migrateStudentMarks: migrateStudentMarks,
    logSubjectKey: logSubjectKey,
    logBelongsToSubject: logBelongsToSubject,
    logsForSubject: logsForSubject,
    tagRecord: tagRecord,
    recordSubjectKey: recordSubjectKey,
    recordsForSubject: recordsForSubject,
    subjectNameMatches: subjectNameMatches,
    filterBySubjectName: filterBySubjectName,
    subjectShortLabel: subjectShortLabel,
    subjectFilePart: subjectFilePart,
    MARK_FIELDS: MARK_FIELDS
  };
})(typeof window !== 'undefined' ? window : globalThis);
