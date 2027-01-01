# رفيق الأستاذ — دليل المنصات والتعديل

## محتويات المصدر

- `client/index.html`: واجهة التطبيق ومنطقه الرئيسي.
- `server/`: مسارات الخادم واختبارات الميزات.
- `android/`: مشروع Android الخاص بـ Capacitor.
- `ios/`: مشروع iOS الخاص بـ Capacitor، أُنشئ عبر `npx cap add ios`.
- `desktop/`: غلاف Electron لنسخة سطح المكتب.
- `capacitor.config.ts`: إعدادات Android وiOS.
- `docs/`: أدلة الميزات والنشر.

## تشغيل وتعديل نسخة الويب

```bash
pnpm install
pnpm dev
```

ثم افتح عنوان Vite المحلي الظاهر في الطرفية. للتحقق:

```bash
pnpm check
pnpm test
pnpm build
```

## Android

يتطلب Java 21 وAndroid SDK:

```bash
pnpm android:sync
cd android
./gradlew assembleDebug
```

لبناء Play Store، استخدم Keystore الخاص بك ولا تشاركه:

```bash
./gradlew bundleRelease
```

## iPhone / iOS

المشروع موجود في مجلد `ios/`. لا يمكن بناء ملف IPA من Linux؛ يلزم جهاز macOS مع Xcode.

على macOS:

```bash
pnpm install
pnpm android:web
npx cap sync ios
npx cap open ios
```

بعد فتح Xcode:

1. اختر فريق Apple Developer المناسب.
2. غيّر Bundle Identifier إذا لزم.
3. اختر جهاز iPhone أو Simulator.
4. نفّذ Build أو Archive ثم التوزيع عبر App Store Connect.

## نسخة سطح المكتب

الغلاف الموجود في `desktop/` يفتح النسخة المنشورة الآمنة داخل تطبيق Electron. لذلك تبقى البيانات المحلية في ملف تعريف Electron، وتعمل وظائف الويب نفسها.

على Windows أو macOS أو Linux:

```bash
cd desktop
npm install
npm start
```

لبناء ملفات التثبيت:

```bash
npm run build:win    # Windows: NSIS وPortable
npm run build:mac    # macOS: DMG وZIP
npm run build:linux  # Linux: AppImage وDEB
```

يمكن تغيير عنوان النسخة التي يفتحها الغلاف:

```bash
RAFIQ_APP_URL=https://teacherapp-mjf7mr8t.manus.space npm start
```

يمكن تغيير العنوان باستخدام المتغير `RAFIQ_APP_URL=...`.

## ملاحظات مهمة

- لا تضع `node_modules` أو مجلدات البناء داخل أرشيف المصدر.
- لا تشارك `android/rafiq-install-release.jks` أو كلمات مرور التوقيع.
- ملف AAB لا يُثبت مباشرة على الهاتف؛ يُرفع عبر Google Play Console.
- نسخة iOS تحتاج macOS/Xcode لإنتاج IPA أو رفعها إلى App Store.
