/* رفيق الأستاذ — منطق النسخ الاحتياطي والاستعادة.
   دوال نقية قابلة للاختبار: إنشاء حمولة النسخة، التحقق الكامل منها
   قبل مسح أي بيانات، وتخطيط الاستعادة مع دمج النسخ التلقائية
   وأرشيف المواسم والفصول بدل محوهما. متوافق مع النسخ القديمة (version 2)
   التي لا تحتوي مخزني backupSnapshots وseasonArchives. */
(function (global) {
  'use strict';

  var FORMAT = 'teacher-assistant-backup';
  var CURRENT_VERSION = 5;

  /* كل مخازن Dexie في التطبيق. */
  var ACADEMIC_STORES = ['groups', 'students', 'behaviorLogs', 'lessons', 'lessonPlans',
    'lessonDocuments', 'timetable', 'studentNotes', 'progressions'];
  var GRADE_IMPORT_STORES = ['gradeImportSnapshots', 'gradeImportChanges'];
  /* مخازن تُستبدل كاملة عند الاستعادة. */
  var REPLACE_STORES = ['settings'].concat(ACADEMIC_STORES, GRADE_IMPORT_STORES);
  /* مخازن محلية تُدمج عند الاستعادة حتى لا تضيع النسخ التلقائية
     (ومنها نسخة «قبل الاستعادة») ولا أرشيف المواسم الحالي. */
  var MERGE_STORES = ['backupSnapshots', 'seasonArchives', 'termArchives', 'documentBlobs'];
  var STORE_NAMES = REPLACE_STORES.concat(MERGE_STORES);

  var PRIMARY_KEYS = { settings: 'key' };
  STORE_NAMES.forEach(function (store) {
    if (!PRIMARY_KEYS[store]) PRIMARY_KEYS[store] = 'id';
  });


  /* تشفير النسخة الخارجية اختياريًا: PBKDF2 + AES-GCM.
     كلمة السر لا تُحفظ؛ بدونها لا تُستعاد النسخة المشفرة. */
  var ENCRYPTED_FORMAT = 'teacher-assistant-backup-encrypted';
  function bytesToBase64(bytes){var out='';for(var i=0;i<bytes.length;i+=32768)out+=String.fromCharCode.apply(null,bytes.subarray(i,i+32768));return btoa(out);}
  function base64ToBytes(text){var raw=atob(String(text||''));var out=new Uint8Array(raw.length);for(var i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
  function isEncryptedPayload(value){return isPlainObject(value)&&value.format===ENCRYPTED_FORMAT&&value.version===1&&typeof value.data==='string';}
  async function deriveBackupKey(password,salt,iterations){
    var material=await crypto.subtle.importKey('raw',new TextEncoder().encode(String(password)),'PBKDF2',false,['deriveKey']);
    return crypto.subtle.deriveKey({name:'PBKDF2',salt:salt,iterations:iterations,hash:'SHA-256'},material,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
  }
  async function encryptPayload(payload,password){
    if(!password||String(password).length<8)throw new Error('كلمة سر النسخة المشفرة قصيرة؛ اختر 8 أحرف على الأقل.');
    var salt=crypto.getRandomValues(new Uint8Array(16));
    var iv=crypto.getRandomValues(new Uint8Array(12));
    var iterations=210000;
    var key=await deriveBackupKey(password,salt,iterations);
    var plain=new TextEncoder().encode(JSON.stringify(payload));
    var cipher=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv:iv},key,plain));
    return {format:ENCRYPTED_FORMAT,version:1,exportedAt:new Date().toISOString(),kdf:{name:'PBKDF2',hash:'SHA-256',iterations:iterations,salt:bytesToBase64(salt)},cipher:{name:'AES-GCM',iv:bytesToBase64(iv)},data:bytesToBase64(cipher)};
  }
  async function decryptPayload(envelope,password){
    if(!isEncryptedPayload(envelope))throw new Error('ملف النسخة المشفرة غير صالح.');
    if(!password)throw new Error('أدخل كلمة سر النسخة المشفرة.');
    try{
      var iterations=Math.max(100000,Math.min(1000000,Number(envelope.kdf&&envelope.kdf.iterations)||210000));
      var key=await deriveBackupKey(password,base64ToBytes(envelope.kdf.salt),iterations);
      var plain=await crypto.subtle.decrypt({name:'AES-GCM',iv:base64ToBytes(envelope.cipher.iv)},key,base64ToBytes(envelope.data));
      return JSON.parse(new TextDecoder().decode(plain));
    }catch(error){throw new Error('كلمة سر النسخة غير صحيحة أو الملف تالف.');}
  }

  function clone(value) {
    return value === undefined ? undefined : JSON.parse(JSON.stringify(value));
  }

  function isPlainObject(value) {
    return !!value && typeof value === 'object' && !Array.isArray(value);
  }


  /* --- إلغاء تكرار محتوى وثائق مكتبة الدروس (1.6.65) ---
     محتوى كل وثيقة (dataUrl + extractedText) يُحفظ مرة واحدة فقط:
     في سجل الوثيقة الحي، أو في مخزن documentBlobs إن حُذفت الوثيقة
     وبقيت مرجعية في نسخة تلقائية/أرشيف، أو مرة واحدة في ملف التصدير.
     النسخ التلقائية والأرشيفات تحمل مراجع blobRef فقط. */
  function blobIdFor(row) {
    if (!row) return '';
    if (row.blobRef) return String(row.blobRef);
    if (row.fingerprint) return 'fp-' + String(row.fingerprint);
    var text = String(row.dataUrl || '') + '|' + String(row.extractedText || '');
    var h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (var i = 0; i < text.length; i++) {
      var ch = text.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return 'blob-' + (h2 >>> 0).toString(16) + (h1 >>> 0).toString(16) + '-' + text.length;
  }

  function hasContent(row) {
    return !!row && (typeof row.dataUrl === 'string' && row.dataUrl.length > 0 ||
      typeof row.extractedText === 'string' && row.extractedText.length > 0);
  }

  /* يحوّل سجلات وثائق إلى مراجع ويجمع محتواها في pool (Map-like object). */
  function extractDocuments(rows, pool) {
    return (rows || []).map(function (row) {
      if (!isPlainObject(row)) return row;
      var copy = clone(row);
      if (hasContent(copy)) {
        var id = blobIdFor(copy);
        if (!pool[id]) pool[id] = { id: id, dataUrl: copy.dataUrl || '', extractedText: copy.extractedText || '' };
        copy.blobRef = id;
        delete copy.dataUrl;
        delete copy.extractedText;
      } else if (copy.blobRef) {
        copy.blobRef = String(copy.blobRef);
      }
      return copy;
    });
  }

  /* صور التلاميذ الاختيارية (الجولة ب): نفس إلغاء التكرار،
     مرجع photoRef في النسخ والمحتوى مرة واحدة في pool. */
  function photoBlobId(dataUrl) {
    return blobIdFor({ dataUrl: dataUrl, extractedText: '' });
  }
  function extractStudentPhotos(rows, pool) {
    return (rows || []).map(function (row) {
      if (!isPlainObject(row)) return row;
      var copy = clone(row);
      if (typeof copy.photoDataUrl === 'string' && copy.photoDataUrl.length > 0) {
        var id = photoBlobId(copy.photoDataUrl);
        if (!pool[id]) pool[id] = { id: id, dataUrl: copy.photoDataUrl, extractedText: '' };
        copy.photoRef = id;
        delete copy.photoDataUrl;
      } else if (copy.photoRef) {
        copy.photoRef = String(copy.photoRef);
      }
      return copy;
    });
  }
  function rehydrateStudentPhotos(rows, pool) {
    return (rows || []).map(function (row) {
      if (!isPlainObject(row) || row.photoDataUrl || !row.photoRef) return clone(row);
      var blob = pool[String(row.photoRef)];
      if (!blob) return clone(row);
      var copy = clone(row);
      copy.photoDataUrl = blob.dataUrl || '';
      return copy;
    });
  }

  /* يحوّل حمولة (ولو متداخلة داخل نسخة/أرشيف) إلى مراجع،
     ويجمع كل المحتوى الموجود فيها في pool. */
  function normalizePayloadDocuments(payload, pool) {
    if (!isPlainObject(payload) || !isPlainObject(payload.stores)) return payload;
    var out = clone(payload);
    if (Array.isArray(out.stores.lessonDocuments)) {
      out.stores.lessonDocuments = extractDocuments(out.stores.lessonDocuments, pool);
    }
    if (Array.isArray(out.stores.students)) {
      out.stores.students = extractStudentPhotos(out.stores.students, pool);
    }
    if (Array.isArray(out.stores.documentBlobs)) {
      out.stores.documentBlobs.forEach(function (blob) {
        if (blob && blob.id && !pool[blob.id]) pool[blob.id] = clone(blob);
      });
      delete out.stores.documentBlobs;
    }
    ['backupSnapshots', 'seasonArchives', 'termArchives'].forEach(function (store) {
      if (!Array.isArray(out.stores[store])) return;
      out.stores[store] = out.stores[store].map(function (row) {
        if (row && isPlainObject(row.payload)) {
          var copy = clone(row);
          copy.payload = normalizePayloadDocuments(copy.payload, pool);
          return copy;
        }
        return row;
      });
    });
    return out;
  }

  function collectPoolFromStores(stores, pool) {
    ((stores && stores.documentBlobs) || []).forEach(function (blob) {
      if (blob && blob.id && !pool[blob.id]) pool[blob.id] = clone(blob);
    });
    ((stores && stores.students) || []).forEach(function (row) {
      if (row && typeof row.photoDataUrl === 'string' && row.photoDataUrl.length > 0) {
        var pid = photoBlobId(row.photoDataUrl);
        if (!pool[pid]) pool[pid] = { id: pid, dataUrl: row.photoDataUrl, extractedText: '' };
      }
    });
    ((stores && stores.lessonDocuments) || []).forEach(function (row) {
      if (hasContent(row)) {
        var id = blobIdFor(row);
        if (!pool[id]) pool[id] = { id: id, dataUrl: row.dataUrl || '', extractedText: row.extractedText || '' };
      }
    });
    ['backupSnapshots', 'seasonArchives', 'termArchives'].forEach(function (store) {
      ((stores && stores[store]) || []).forEach(function (row) {
        if (row && isPlainObject(row.payload)) normalizePayloadDocuments(row.payload, pool);
      });
    });
    return pool;
  }

  function referencedBlobIds(stores) {
    var refs = {};
    function scanPayload(payload) {
      if (!isPlainObject(payload) || !isPlainObject(payload.stores)) return;
      (payload.stores.students || []).forEach(function (row) {
        if (row && row.photoRef) refs[String(row.photoRef)] = true;
        else if (row && row.photoDataUrl) refs[photoBlobId(row.photoDataUrl)] = true;
      });
      (payload.stores.lessonDocuments || []).forEach(function (row) {
        if (row && row.blobRef) refs[String(row.blobRef)] = true;
        else if (hasContent(row)) refs[blobIdFor(row)] = true;
      });
      ['backupSnapshots', 'seasonArchives', 'termArchives'].forEach(function (store) {
        (payload.stores[store] || []).forEach(function (row) {
          if (row && isPlainObject(row.payload)) scanPayload(row.payload);
        });
      });
    }
    ['backupSnapshots', 'seasonArchives', 'termArchives'].forEach(function (store) {
      ((stores && stores[store]) || []).forEach(function (row) {
        if (row && isPlainObject(row.payload)) scanPayload(row.payload);
      });
    });
    return refs;
  }

  /* يعيد محتوى الوثائق إلى سجلاتها من pool؛ ما لا يوجد محتواه
     يبقى مرجعًا كما هو (لا يُخترع محتوى ولا يُحذف السجل). */
  function rehydrateDocuments(rows, pool) {
    return (rows || []).map(function (row) {
      if (!isPlainObject(row) || hasContent(row) || !row.blobRef) return clone(row);
      var blob = pool[String(row.blobRef)];
      if (!blob) return clone(row);
      var copy = clone(row);
      copy.dataUrl = blob.dataUrl || '';
      copy.extractedText = blob.extractedText || '';
      return copy;
    });
  }

  /* إنشاء حمولة نسخة احتياطية.
     includeLocalStores: للتصدير الخارجي فقط، حتى تشمل النسخة
     النسخ التلقائية وأرشيف المواسم. النسخ الداخلية (تلقائية/أرشيف)
     تستثنيهما تجنبًا لتضخم متداخل، والاستعادة تحفظ الحالي منهما. */
  function createPayload(stores, options) {
    options = options || {};
    var names = options.includeLocalStores ? STORE_NAMES : REPLACE_STORES;
    var out = {};
    names.forEach(function (store) {
      var rows = stores && Array.isArray(stores[store]) ? stores[store] : [];
      out[store] = clone(rows);
    });
    /* وثائق المكتبة مراجع فقط داخل الحمولة؛ المحتوى مرة واحدة:
       في التصدير الخارجي داخل documentBlobs، وفي النسخ الداخلية
       يبقى في سجلات الوثائق الحية/مخزن documentBlobs على الجهاز. */
    var pool = {};
    var normalized = normalizePayloadDocuments({ stores: out }, pool);
    out = normalized.stores;
    if (options.includeLocalStores) {
      collectPoolFromStores(stores, pool);
      var needed = referencedBlobIds(out);
      (out.lessonDocuments || []).forEach(function (row) {
        if (row && row.blobRef) needed[String(row.blobRef)] = true;
      });
      (out.students || []).forEach(function (row) {
        if (row && row.photoRef) needed[String(row.photoRef)] = true;
      });
      out.documentBlobs = Object.keys(needed).filter(function (id) { return pool[id]; })
        .sort().map(function (id) { return pool[id]; });
    }
    return {
      format: FORMAT,
      version: CURRENT_VERSION,
      reason: options.reason || 'manual',
      exportedAt: options.exportedAt || new Date().toISOString(),
      schoolYear: options.schoolYear || '',
      stores: out
    };
  }

  /* التحقق الكامل من حمولة قبل أي مسح أو كتابة.
     يرمي Error برسالة عربية مفهومة عند أول خلل. */
  function validatePayload(payload) {
    if (!isPlainObject(payload)) throw new Error('ملف النسخة الاحتياطية غير صالح: المحتوى ليس كائنًا.');
    if (payload.format !== undefined && payload.format !== FORMAT) {
      throw new Error('ملف النسخة الاحتياطية غير صالح: صيغة غير معروفة.');
    }
    if (payload.version !== undefined) {
      if (typeof payload.version !== 'number' || !isFinite(payload.version) || payload.version < 1) {
        throw new Error('ملف النسخة الاحتياطية غير صالح: رقم إصدار غير مفهوم.');
      }
      if (payload.version > CURRENT_VERSION) {
        throw new Error('هذه النسخة الاحتياطية من إصدار أحدث من التطبيق؛ حدّث التطبيق أولًا ثم استعدها.');
      }
    }
    if (!isPlainObject(payload.stores)) {
      throw new Error('ملف النسخة الاحتياطية غير صالح: لا يحتوي بيانات المخازن.');
    }
    var counts = {};
    var unknownStores = [];
    Object.keys(payload.stores).forEach(function (store) {
      if (STORE_NAMES.indexOf(store) === -1) unknownStores.push(store);
    });
    STORE_NAMES.forEach(function (store) {
      var rows = payload.stores[store];
      if (rows === undefined) { counts[store] = null; return; }
      if (!Array.isArray(rows)) {
        throw new Error('ملف النسخة الاحتياطية تالف: مخزن «' + store + '» ليس قائمة.');
      }
      var key = PRIMARY_KEYS[store];
      var seen = {};
      rows.forEach(function (row, index) {
        if (!isPlainObject(row)) {
          throw new Error('ملف النسخة الاحتياطية تالف: سجل غير صالح في «' + store + '» (موضع ' + (index + 1) + ').');
        }
        var id = row[key];
        if (id === undefined || id === null || id === '') {
          throw new Error('ملف النسخة الاحتياطية تالف: سجل بلا معرّف في «' + store + '» (موضع ' + (index + 1) + ').');
        }
        var marker = typeof id + ':' + String(id);
        if (seen[marker]) {
          throw new Error('ملف النسخة الاحتياطية تالف: معرّف مكرر في «' + store + '».');
        }
        seen[marker] = true;
      });
      counts[store] = rows.length;
    });
    /* نسخة بلا أي مخزن معروف ليست نسخة من هذا التطبيق. */
    var knownPresent = STORE_NAMES.some(function (store) { return counts[store] !== null; });
    if (!knownPresent) throw new Error('ملف النسخة الاحتياطية غير صالح: لا يحتوي أي بيانات معروفة.');
    return { counts: counts, unknownStores: unknownStores, version: payload.version || 1 };
  }

  function mergeRows(currentRows, incomingRows) {
    var byId = {};
    var order = [];
    (currentRows || []).concat(incomingRows || []).forEach(function (row) {
      var marker = typeof row.id + ':' + String(row.id);
      if (!byId[marker]) order.push(marker);
      byId[marker] = row;
    });
    return order.map(function (marker) { return clone(byId[marker]); });
  }

  /* تخطيط الاستعادة دون تنفيذها:
     - مخازن الاستبدال: من الحمولة، والمفقود منها في نسخة قديمة = فارغ.
     - مخازن الدمج: اتحاد الحالي والوارد؛ وإن غابت من الحمولة
       (نسخة قديمة أو داخلية) يبقى الحالي كما هو. */
  function planRestore(payload, currentStores) {
    var validation = validatePayload(payload);
    currentStores = currentStores || {};
    /* تجميع محتوى الوثائق من كل المصادر مرة واحدة: الحمولة
       (ولو قديمة بمحتوى كامل متداخل)، والحالة الحالية على الجهاز. */
    var pool = {};
    var normalizedPayload = normalizePayloadDocuments(payload, pool);
    collectPoolFromStores(currentStores, pool);
    var replace = {};
    REPLACE_STORES.forEach(function (store) {
      replace[store] = clone(normalizedPayload.stores[store] || []);
    });
    /* سجلات الوثائق الحية تعود كاملة المحتوى كما كانت قبل 1.6.65. */
    replace.lessonDocuments = rehydrateDocuments(replace.lessonDocuments, pool);
    replace.students = rehydrateStudentPhotos(replace.students, pool);
    var merge = {};
    MERGE_STORES.forEach(function (store) {
      if (store === 'documentBlobs') { merge[store] = []; return; }
      var incoming = normalizedPayload.stores[store];
      var current = (currentStores[store] || []).map(function (row) {
        if (row && isPlainObject(row.payload)) {
          var copy = clone(row);
          copy.payload = normalizePayloadDocuments(copy.payload, pool);
          return copy;
        }
        return clone(row);
      });
      if (incoming === undefined) {
        merge[store] = current;
      } else {
        merge[store] = mergeRows(current, incoming);
      }
    });
    /* مخزن المحتوى يحتفظ فقط بما ترجعه النسخ/الأرشيفات ولا يوجد
       في سجلات الوثائق الحية المستعادة، فلا نسخة ثانية من أي وثيقة. */
    var liveRefs = {};
    replace.students.forEach(function (row) {
      if (row && row.photoRef) liveRefs[String(row.photoRef)] = true;
      else if (row && row.photoDataUrl) liveRefs[photoBlobId(row.photoDataUrl)] = true;
    });
    replace.lessonDocuments.forEach(function (row) {
      if (row && row.blobRef) liveRefs[String(row.blobRef)] = true;
      else if (hasContent(row)) liveRefs[blobIdFor(row)] = true;
    });
    var refs = referencedBlobIds(merge);
    merge.documentBlobs = Object.keys(refs)
      .filter(function (id) { return !liveRefs[id] && pool[id]; })
      .sort()
      .map(function (id) { return pool[id]; });
    /* إبقاء أحدث 8 نسخ تلقائية كما في سلوك التطبيق الحالي. */
    merge.backupSnapshots = merge.backupSnapshots
      .slice()
      .sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); })
      .slice(0, 8);
    return { replace: replace, merge: merge, validation: validation };
  }

  function summarizePayload(payload) {
    var validation = validatePayload(payload);
    var total = 0;
    STORE_NAMES.forEach(function (store) {
      if (validation.counts[store]) total += validation.counts[store];
    });
    return {
      version: validation.version,
      exportedAt: payload.exportedAt || '',
      schoolYear: payload.schoolYear || '',
      counts: validation.counts,
      totalRecords: total,
      unknownStores: validation.unknownStores
    };
  }

  var api = {
    FORMAT: FORMAT,
    CURRENT_VERSION: CURRENT_VERSION,
    ACADEMIC_STORES: ACADEMIC_STORES,
    GRADE_IMPORT_STORES: GRADE_IMPORT_STORES,
    REPLACE_STORES: REPLACE_STORES,
    MERGE_STORES: MERGE_STORES,
    STORE_NAMES: STORE_NAMES,
    PRIMARY_KEYS: PRIMARY_KEYS,
    createPayload: createPayload,
    validatePayload: validatePayload,
    planRestore: planRestore,
    summarizePayload: summarizePayload,
    blobIdFor: blobIdFor,
    normalizePayloadDocuments: normalizePayloadDocuments,
    referencedBlobIds: referencedBlobIds,
    rehydrateDocuments: rehydrateDocuments,
    photoBlobId: photoBlobId,
    extractStudentPhotos: extractStudentPhotos,
    rehydrateStudentPhotos: rehydrateStudentPhotos,
    ENCRYPTED_FORMAT: ENCRYPTED_FORMAT,
    isEncryptedPayload: isEncryptedPayload,
    encryptPayload: encryptPayload,
    decryptPayload: decryptPayload
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantBackup = api;
})(typeof window !== 'undefined' ? window : globalThis);
