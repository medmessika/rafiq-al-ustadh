# حزمة مصدر رفيق الأستاذ

تحتوي هذه الحزمة على مصدر تطبيق **رفيق الأستاذ** للويب وAndroid. لا تحتوي على مفتاح التوقيع أو كلمات مروره حفاظاً على أمن النشر.

## معلومات الإصدار المرفق

| البند | القيمة |
|---|---|
| اسم التطبيق | رفيق الأستاذ |
| اسم الإصدار | 1.6.9 |
| رقم البناء | 46 |
| معرف الحزمة | `dz.messika.teacherassistant.latest` |

توجد حزمة الرفع إلى Google Play بصيغة **AAB** في ملف مستقل باسم `rafiq-al-ustadh-1.6.9-play-store-build46.aab`. لا تُثبت صيغة AAB مباشرةً على الهاتف؛ تُرفع فقط عبر Google Play Console.

| العنصر | الوصف |
|---|---|
| `client/index.html` | واجهة التطبيق ومنطق Vue الرئيسي. |
| `android/` | مشروع Android المبني بـ Capacitor. |
| `server/` | اختبارات التطبيق وملفات الخادم المساندة. |
| `package.json` | أوامر التطوير والاختبار ومكتبات المشروع. |

## التشغيل محلياً

ثبّت Node.js 22 أو أحدث، ثم نفّذ من مجلد المشروع:

```bash
pnpm install
pnpm dev
```

ولتشغيل الاختبارات:

```bash
pnpm test
```

## بناء Android

بعد تثبيت Android SDK وJava 21، نفّذ:

```bash
pnpm android:sync
cd android
./gradlew assembleDebug
```

## بناء Google Play

لا تضع ملف Keystore أو `signing.properties` في Git أو في أي مشاركة عامة. أنشئ الملف محلياً داخل مجلد `android/` وفق النموذج `android/signing.properties.example`، ثم نفّذ:

```bash
pnpm android:sync
cd android
./gradlew bundleRelease
```

ينتج ملف النشر في:

```text
android/app/build/outputs/bundle/release/app-release.aab
```

> كل تحديث إلى Google Play يحتاج إلى رقم `versionCode` أعلى من الحزمة السابقة.

## ملفات مستبعدة عمداً

يستبعد أرشيف المصدر ملفات `node_modules` ومجلدات البناء وملفات Android المؤقتة، وكذلك `signing.properties` وملفات Keystore وملفات البيئة وكلمات المرور. احتفظ بمفتاح التوقيع الخاص بك في مكان آمن؛ لا يمكن استعمال مفتاح مختلف لتحديث تطبيق منشور من دون إعداد Google Play App Signing بصورة صحيحة.
