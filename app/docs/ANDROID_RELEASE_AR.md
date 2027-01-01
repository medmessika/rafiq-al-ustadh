# تجهيز إصدار Google Play

## ما يُرفع إلى المتجر

استخدم ملف **AAB موقّعاً** للنشر في Google Play. ملف APK التجريبي مخصص للتثبيت اليدوي واختبار الهاتف، وليس ملف النشر الرئيسي. يعتمد Google Play ملف AAB لإنشاء APK مناسب لكل جهاز.[1] تم التحقق من بناء AAB في هذا المشروع، لكنه **غير موقّع** حالياً لأن مفتاح النشر يجب أن يبقى ملكاً لصاحب التطبيق ولا يضاف إلى المصدر.

## خطوات الإصدار

افتح مجلد `android/` في Android Studio بعد تنفيذ `pnpm android:sync`. من القائمة اختر **Build → Generate Signed Bundle / APK → Android App Bundle**، ثم أنشئ أو اختر ملف توقيع خاصاً بك. احتفظ بملف التوقيع وكلمة مروره في مكان آمن؛ ستحتاج إليهما لتوقيع كل تحديث لاحق. يتضمن المشروع ملف `android/signing.properties.example` لربط المفتاح محلياً؛ انسخه باسم `signing.properties` واملأه محلياً فقط، لأنه مستبعد من المصدر.

قبل رفع AAB، أنشئ التطبيق في Play Console بالمعرّف `dz.messika.teacherassistant`. معرف الحزمة فريد ودائم، ولذلك لا تغيّره بعد بدء النشر. أكمل بيانات المتجر وإعلان المحتوى وسياسة الخصوصية وبيانات سلامة البيانات بما يطابق طريقة استخدام التطبيق لبيانات التلاميذ.[2]

ابدأ بمسار اختبار داخلي أو مغلق، وثبّت النسخة على هاتف حقيقي وأكمل الاختبارات في `ANDROID_TESTING_AR.md`. بعد نجاح الاختبارات ومراجعة بيانات المتجر، انقل الإصدار إلى الإنتاج. قد تفرض حسابات المطور الشخصية الحديثة متطلبات اختبار إضافية قبل الإتاحة العامة؛ تظهر المتطلبات الخاصة بحسابك داخل Play Console.[2]

## أوامر المشروع

```bash
pnpm android:web
pnpm android:sync
pnpm android:open
```

## المراجع

[1]: https://developer.android.com/guide/app-bundle "Android App Bundles — Android Developers"
[2]: https://support.google.com/googleplay/android-developer/answer/9859152?hl=en "Create and set up your app — Google Play Console Help"
