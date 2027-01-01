/* رفيق الأستاذ — منطق قفل التطبيق برقم PIN.
   وحدة نقية قابلة للاختبار، دون أي اعتماد على الواجهة أو التخزين:
   الواجهة مسؤولة عن حفظ السجل وحالة المحاولات أينما تشاء.

   الخوارزمية: PBKDF2-HMAC-SHA-256 بملح عشوائي 16 بايت وتكرار
   افتراضي 100000، عبر crypto.subtle عند توفره (المتصفح وAndroid
   WebView في سياق آمن). عند غياب crypto.subtle يُستخدم بديل متزامن
   مكتوب هنا (SHA-256 + HMAC + PBKDF2 بلغة JavaScript نقية) ينتج
   النتيجة نفسها حرفيًا، فيتحقق أي سجل في البيئتين. لا يُحفظ الـPIN
   نصيًا أبدًا؛ السجل يحمل الملح والبصمة فقط.

   حد الأمان: هذا قفل واجهة يمنع العبث العابر بالهاتف، وليس تشفيرًا
   للبيانات. من يصل إلى ملفات التطبيق يستطيع تجاوز القفل أو تخمين
   PIN قصير دون اتصال، لأن فضاء 4 أرقام صغير مهما كان التكرار. */
(function (global) {
  'use strict';

  var VERSION = 1;
  var ALGORITHM = 'PBKDF2-HMAC-SHA-256';
  var MIN_PIN_LENGTH = 4;
  var MAX_PIN_LENGTH = 8;
  var SALT_BYTES = 16;
  var HASH_BYTES = 32;
  var DEFAULT_ITERATIONS = 100000;
  /* سقف يمنع سجلًا معدّلًا من تعليق التحقق بتكرار ضخم. */
  var MAX_ITERATIONS = 2000000;
  var MAX_ATTEMPTS_BEFORE_LOCKOUT = 5;
  var BASE_LOCKOUT_MS = 30000;
  var MAX_LOCKOUT_MS = 15 * 60 * 1000;

  /* ---------- أدوات بايتات وhex ---------- */

  function bytesToHex(bytes) {
    var hex = '';
    for (var i = 0; i < bytes.length; i++) {
      hex += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    }
    return hex;
  }

  function hexToBytes(hex) {
    if (typeof hex !== 'string' || hex.length % 2 !== 0 || /[^0-9a-fA-F]/.test(hex)) return null;
    var bytes = new Uint8Array(hex.length / 2);
    for (var i = 0; i < bytes.length; i++) bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    return bytes;
  }

  /* مقارنة ثابتة الزمن قدر الإمكان: لا خروج مبكر عند أول اختلاف. */
  function timingSafeEqual(a, b) {
    var diff = a.length ^ b.length;
    var length = Math.max(a.length, b.length);
    for (var i = 0; i < length; i++) {
      diff |= (a[i % Math.max(a.length, 1)] || 0) ^ (b[i % Math.max(b.length, 1)] || 0);
    }
    return diff === 0;
  }

  /* ---------- صيغة الـPIN ---------- */

  /* تحويل الأرقام العربية المشرقية (٠١٢٣) والفارسية (۰۱۲۳) إلى لاتينية،
     حتى لا يُقفل المستخدم خارجًا إن كتب بلوحة مفاتيح عربية. */
  function normalizePin(pin) {
    if (typeof pin !== 'string') return pin;
    return pin.replace(/[\u0660-\u0669\u06F0-\u06F9]/g, function (ch) {
      var code = ch.charCodeAt(0);
      return String(code >= 0x06F0 ? code - 0x06F0 : code - 0x0660);
    });
  }

  /* { ok: true } أو { ok: false, reason } حيث reason إحدى:
     'not-a-string' | 'non-digit' | 'too-short' | 'too-long'
     لتترجمها الواجهة كما تشاء. */
  function validatePin(pin) {
    if (typeof pin !== 'string') return { ok: false, reason: 'not-a-string' };
    var normalized = normalizePin(pin);
    if (/[^0-9]/.test(normalized)) return { ok: false, reason: 'non-digit' };
    if (normalized.length < MIN_PIN_LENGTH) return { ok: false, reason: 'too-short' };
    if (normalized.length > MAX_PIN_LENGTH) return { ok: false, reason: 'too-long' };
    return { ok: true };
  }

  function isValidPinFormat(pin) {
    return validatePin(pin).ok;
  }

  /* تأكيد التطابق عند الإنشاء/التغيير: لا يصح إلا بصيغة صالحة للطرفين. */
  function pinsMatch(pin, confirmation) {
    if (!isValidPinFormat(pin) || !isValidPinFormat(confirmation)) return false;
    var a = normalizePin(pin);
    var b = normalizePin(confirmation);
    var diff = a.length ^ b.length;
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      diff |= (a.charCodeAt(i % a.length) || 0) ^ (b.charCodeAt(i % b.length) || 0);
    }
    return diff === 0;
  }

  function pinToBytes(pin) {
    var normalized = normalizePin(pin);
    var bytes = new Uint8Array(normalized.length);
    for (var i = 0; i < normalized.length; i++) bytes[i] = normalized.charCodeAt(i);
    return bytes;
  }

  /* ---------- SHA-256 نقية (البديل المتزامن) ---------- */

  /* ثوابت SHA-256 مشتقة من جذور الأعداد الأولية كما في المواصفة،
     بدل نسخ 72 ثابتًا يدويًا عرضة لخطأ مطبعي. */
  var sha256K = null;
  var sha256H0 = null;
  function sha256Constants() {
    if (sha256K) return;
    var primes = [];
    var candidate = 2;
    while (primes.length < 64) {
      var isPrime = true;
      for (var d = 2; d * d <= candidate; d++) {
        if (candidate % d === 0) { isPrime = false; break; }
      }
      if (isPrime) primes.push(candidate);
      candidate++;
    }
    sha256K = primes.map(function (p) {
      var c = Math.cbrt(p);
      return Math.floor((c - Math.floor(c)) * 4294967296);
    });
    sha256H0 = primes.slice(0, 8).map(function (p) {
      var s = Math.sqrt(p);
      return Math.floor((s - Math.floor(s)) * 4294967296);
    });
  }

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256Bytes(input) {
    sha256Constants();
    var bitLength = input.length * 8;
    var paddedLength = Math.ceil((input.length + 9) / 64) * 64;
    var padded = new Uint8Array(paddedLength);
    padded.set(input);
    padded[input.length] = 0x80;
    var view = new DataView(padded.buffer);
    view.setUint32(paddedLength - 4, bitLength >>> 0);
    view.setUint32(paddedLength - 8, Math.floor(bitLength / 4294967296));

    var h = sha256H0.slice();
    var w = new Array(64);
    for (var block = 0; block < paddedLength; block += 64) {
      var t;
      for (t = 0; t < 16; t++) w[t] = view.getUint32(block + t * 4);
      for (t = 16; t < 64; t++) {
        var s0 = rotr(w[t - 15], 7) ^ rotr(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        var s1 = rotr(w[t - 2], 17) ^ rotr(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }
      var a = h[0], b = h[1], c = h[2], d = h[3], e = h[4], f = h[5], g = h[6], hh = h[7];
      for (t = 0; t < 64; t++) {
        var sum1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var temp1 = (hh + sum1 + ch + sha256K[t] + w[t]) >>> 0;
        var sum0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var temp2 = (sum0 + maj) >>> 0;
        hh = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }
      h[0] = (h[0] + a) >>> 0; h[1] = (h[1] + b) >>> 0;
      h[2] = (h[2] + c) >>> 0; h[3] = (h[3] + d) >>> 0;
      h[4] = (h[4] + e) >>> 0; h[5] = (h[5] + f) >>> 0;
      h[6] = (h[6] + g) >>> 0; h[7] = (h[7] + hh) >>> 0;
    }
    var out = new Uint8Array(32);
    var outView = new DataView(out.buffer);
    for (var i = 0; i < 8; i++) outView.setUint32(i * 4, h[i]);
    return out;
  }

  function hmacSha256(key, message) {
    var blockKey = key.length > 64 ? sha256Bytes(key) : key;
    var inner = new Uint8Array(64 + message.length);
    var outer = new Uint8Array(64 + 32);
    for (var i = 0; i < 64; i++) {
      var byte = i < blockKey.length ? blockKey[i] : 0;
      inner[i] = byte ^ 0x36;
      outer[i] = byte ^ 0x5c;
    }
    inner.set(message, 64);
    outer.set(sha256Bytes(inner), 64);
    return sha256Bytes(outer);
  }

  /* PBKDF2-HMAC-SHA-256 بمخرج 32 بايت (كتلة واحدة). */
  function pbkdf2Sync(pinBytes, saltBytes, iterations) {
    var first = new Uint8Array(saltBytes.length + 4);
    first.set(saltBytes);
    first[saltBytes.length + 3] = 1; /* INT32BE(1) */
    var u = hmacSha256(pinBytes, first);
    var result = new Uint8Array(u);
    for (var i = 1; i < iterations; i++) {
      u = hmacSha256(pinBytes, u);
      for (var j = 0; j < HASH_BYTES; j++) result[j] ^= u[j];
    }
    return result;
  }

  function subtleCrypto() {
    var cryptoObject = typeof global !== 'undefined' ? global.crypto : null;
    return cryptoObject && cryptoObject.subtle && cryptoObject.subtle.deriveBits
      ? cryptoObject.subtle
      : null;
  }

  async function pbkdf2(pinBytes, saltBytes, iterations) {
    var subtle = subtleCrypto();
    if (subtle) {
      try {
        var key = await subtle.importKey('raw', pinBytes, 'PBKDF2', false, ['deriveBits']);
        var bits = await subtle.deriveBits(
          { name: 'PBKDF2', salt: saltBytes, iterations: iterations, hash: 'SHA-256' },
          key,
          HASH_BYTES * 8
        );
        return new Uint8Array(bits);
      } catch (error) {
        /* أي فشل في WebCrypto يرجع للبديل المتزامن بالنتيجة نفسها. */
      }
    }
    return pbkdf2Sync(pinBytes, saltBytes, iterations);
  }

  /* ---------- سجل القفل ---------- */

  function randomSaltBytes(options) {
    if (options && options.salt !== undefined) {
      var provided = typeof options.salt === 'string' ? hexToBytes(options.salt) : options.salt;
      if (!provided || provided.length < 8) throw new Error('invalid-salt');
      return new Uint8Array(provided);
    }
    if (options && typeof options.randomBytes === 'function') {
      return new Uint8Array(options.randomBytes(SALT_BYTES));
    }
    var cryptoObject = typeof global !== 'undefined' ? global.crypto : null;
    if (cryptoObject && cryptoObject.getRandomValues) {
      return cryptoObject.getRandomValues(new Uint8Array(SALT_BYTES));
    }
    /* آخر ملاذ عند غياب أي مصدر عشوائي آمن: أضعف، لكنه لا يحدث عمليًا
       في المتصفحات وWebView الحديثة حيث getRandomValues متاح دائمًا. */
    var fallback = new Uint8Array(SALT_BYTES);
    for (var i = 0; i < SALT_BYTES; i++) fallback[i] = Math.floor(Math.random() * 256);
    return fallback;
  }

  function resolveIterations(options) {
    var iterations = options && options.iterations;
    if (typeof iterations !== 'number' || !isFinite(iterations) || iterations < 1) {
      return DEFAULT_ITERATIONS;
    }
    return Math.min(Math.floor(iterations), MAX_ITERATIONS);
  }

  function buildRecord(saltBytes, hashBytes, iterations, options) {
    var now = options && options.now !== undefined ? new Date(options.now) : new Date();
    return {
      version: VERSION,
      algorithm: ALGORITHM,
      iterations: iterations,
      salt: bytesToHex(saltBytes),
      hash: bytesToHex(hashBytes),
      createdAt: now.toISOString()
    };
  }

  function assertValidPin(pin) {
    var result = validatePin(pin);
    if (!result.ok) {
      var error = new Error('invalid-pin-format: ' + result.reason);
      error.reason = result.reason;
      throw error;
    }
  }

  /* إنشاء سجل قفل من PIN. options اختيارية (للاختبار أساسًا):
     { iterations, salt (hex أو Uint8Array), randomBytes(n), now }.
     يرفض (reject) عند صيغة PIN غير صالحة. */
  async function createLockRecord(pin, options) {
    assertValidPin(pin);
    var iterations = resolveIterations(options);
    var saltBytes = randomSaltBytes(options);
    var hashBytes = await pbkdf2(pinToBytes(pin), saltBytes, iterations);
    return buildRecord(saltBytes, hashBytes, iterations, options);
  }

  /* النسخة المتزامنة بالبديل النقي دائمًا؛ النتيجة مطابقة للأصلية. */
  function createLockRecordSync(pin, options) {
    assertValidPin(pin);
    var iterations = resolveIterations(options);
    var saltBytes = randomSaltBytes(options);
    var hashBytes = pbkdf2Sync(pinToBytes(pin), saltBytes, iterations);
    return buildRecord(saltBytes, hashBytes, iterations, options);
  }

  /* فحص بنيوي لسجل محفوظ قبل الاعتماد عليه (مثلًا: هل القفل مفعّل؟). */
  function isLockRecord(record) {
    if (!record || typeof record !== 'object') return false;
    if (record.version !== VERSION || record.algorithm !== ALGORITHM) return false;
    if (typeof record.iterations !== 'number' || record.iterations < 1 ||
        record.iterations > MAX_ITERATIONS) return false;
    var salt = hexToBytes(record.salt);
    var hash = hexToBytes(record.hash);
    return !!salt && salt.length >= 8 && salt.length <= 64 &&
      !!hash && hash.length === HASH_BYTES;
  }

  /* التحقق من PIN مقابل السجل. يعيد false (ولا يرمي) عند PIN بصيغة
     غير صالحة أو سجل تالف/معدّل. */
  async function verifyPin(pin, record) {
    if (!isValidPinFormat(pin) || !isLockRecord(record)) return false;
    var candidate = await pbkdf2(pinToBytes(pin), hexToBytes(record.salt), record.iterations);
    return timingSafeEqual(candidate, hexToBytes(record.hash));
  }

  function verifyPinSync(pin, record) {
    if (!isValidPinFormat(pin) || !isLockRecord(record)) return false;
    var candidate = pbkdf2Sync(pinToBytes(pin), hexToBytes(record.salt), record.iterations);
    return timingSafeEqual(candidate, hexToBytes(record.hash));
  }

  /* ---------- محاولات ومهلة (دوال نقية على timestamps) ---------- */

  /* حالة المحاولات: { failedAttempts, lockoutCount, lockedUntil, lastFailedAt }
     كل الأزمنة milliseconds منذ epoch، و0 تعني «لا شيء». الحالة قابلة
     للحفظ كما هي (JSON) حتى تصمد المهلة أمام إغلاق التطبيق. */

  function createAttemptState() {
    return { failedAttempts: 0, lockoutCount: 0, lockedUntil: 0, lastFailedAt: 0 };
  }

  /* تنقية حالة قادمة من التخزين قبل استعمالها. */
  function normalizeAttemptState(state) {
    var clean = createAttemptState();
    if (!state || typeof state !== 'object') return clean;
    ['failedAttempts', 'lockoutCount', 'lockedUntil', 'lastFailedAt'].forEach(function (field) {
      var value = state[field];
      if (typeof value === 'number' && isFinite(value) && value > 0) {
        clean[field] = Math.floor(value);
      }
    });
    return clean;
  }

  /* مدة المهلة عند الإغلاق رقم lockoutCount: 30ث ثم 60ث ثم 120ث...
     بسقف 15 دقيقة. صفر إن لم يحدث إغلاق بعد. */
  function lockoutDurationMs(lockoutCount) {
    if (typeof lockoutCount !== 'number' || lockoutCount < 1) return 0;
    return Math.min(BASE_LOCKOUT_MS * Math.pow(2, lockoutCount - 1), MAX_LOCKOUT_MS);
  }

  function getLockoutStatus(state, now) {
    var clean = normalizeAttemptState(state);
    var at = typeof now === 'number' && isFinite(now) ? now : Date.now();
    var remainingMs = Math.max(0, clean.lockedUntil - at);
    var locked = remainingMs > 0;
    return {
      locked: locked,
      remainingMs: remainingMs,
      remainingSeconds: Math.ceil(remainingMs / 1000),
      failedAttempts: clean.failedAttempts,
      attemptsRemaining: locked
        ? 0
        : Math.max(0, MAX_ATTEMPTS_BEFORE_LOCKOUT - clean.failedAttempts),
      lockoutCount: clean.lockoutCount,
      lockedUntil: clean.lockedUntil
    };
  }

  function isLocked(state, now) {
    return getLockoutStatus(state, now).locked;
  }

  /* تسجيل محاولة فاشلة؛ يعيد حالة جديدة دون تعديل المدخلة.
     المحاولات أثناء المهلة لا تمدّدها. عند بلوغ الحد تبدأ مهلة
     متصاعدة ويُصفَّر عدّاد المحاولات لما بعد انتهائها، بينما يبقى
     lockoutCount للتصعيد حتى نجاح يصفّر كل شيء. */
  function registerFailedAttempt(state, now) {
    var clean = normalizeAttemptState(state);
    var at = typeof now === 'number' && isFinite(now) ? now : Date.now();
    if (clean.lockedUntil > at) return clean;
    clean.failedAttempts += 1;
    clean.lastFailedAt = at;
    clean.lockedUntil = 0;
    if (clean.failedAttempts >= MAX_ATTEMPTS_BEFORE_LOCKOUT) {
      clean.lockoutCount += 1;
      clean.lockedUntil = at + lockoutDurationMs(clean.lockoutCount);
      clean.failedAttempts = 0;
    }
    return clean;
  }

  /* نجاح الدخول يصفّر المحاولات والتصعيد معًا. */
  function registerSuccessfulAttempt() {
    return createAttemptState();
  }

  var api = {
    VERSION: VERSION,
    ALGORITHM: ALGORITHM,
    MIN_PIN_LENGTH: MIN_PIN_LENGTH,
    MAX_PIN_LENGTH: MAX_PIN_LENGTH,
    SALT_BYTES: SALT_BYTES,
    DEFAULT_ITERATIONS: DEFAULT_ITERATIONS,
    MAX_ATTEMPTS_BEFORE_LOCKOUT: MAX_ATTEMPTS_BEFORE_LOCKOUT,
    BASE_LOCKOUT_MS: BASE_LOCKOUT_MS,
    MAX_LOCKOUT_MS: MAX_LOCKOUT_MS,
    normalizePin: normalizePin,
    validatePin: validatePin,
    isValidPinFormat: isValidPinFormat,
    pinsMatch: pinsMatch,
    createLockRecord: createLockRecord,
    createLockRecordSync: createLockRecordSync,
    isLockRecord: isLockRecord,
    verifyPin: verifyPin,
    verifyPinSync: verifyPinSync,
    createAttemptState: createAttemptState,
    normalizeAttemptState: normalizeAttemptState,
    lockoutDurationMs: lockoutDurationMs,
    getLockoutStatus: getLockoutStatus,
    isLocked: isLocked,
    registerFailedAttempt: registerFailedAttempt,
    registerSuccessfulAttempt: registerSuccessfulAttempt
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  global.TeacherAssistantAppLock = api;
})(typeof window !== 'undefined' ? window : globalThis);
