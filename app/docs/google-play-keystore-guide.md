# دليل Keystore والنشر الأول لتطبيق رفيق الأستاذ

> **قاعدة أساسية:** أنشئ Keystore جديداً فقط قبل أول رفع للتطبيق بهذا المعرّف إلى Google Play. بعد الرفع الأول، احتفظ بالمفتاح نفسه لتوقيع كل تحديث لاحق، أو استخدم مسار إعادة تعيين *مفتاح الرفع* من Play Console عند الحاجة.

## 1. إنشاء Keystore لأول إصدار

استخدم Java JDK على حاسوب آمن، ثم نفّذ الأمر الآتي من الطرفية. اختر كلمات مرور قوية وفريدة، ولا ترسل ملف المفتاح أو كلماته عبر البريد أو المحادثات.

```bash
keytool -genkeypair -v \
  -keystore rafiq-al-ustadh-upload.jks \
  -storetype JKS \
  -alias rafiq-upload \
  -keyalg RSA \
  -keysize 4096 \
  -validity 10000 \
  -dname "CN=Mohamed Messika, OU=Education, O=Independent, L=Alger, ST=Algiers, C=DZ"
```

بعد الإنشاء، تحقّق من المفتاح وبصمته عبر:

```bash
keytool -list -v -keystore rafiq-al-ustadh-upload.jks -alias rafiq-upload
```

احفظ ملف `.jks` في مكانين احتياطيين مشفّرين على الأقل، واحفظ كلمات المرور في مدير كلمات مرور. لا ترفعه إلى GitHub ولا تضعه داخل مشروع التطبيق. عند استخدام **Play App Signing**، يكون هذا عادةً *مفتاح الرفع* الذي يوقّع ملف AAB قبل رفعه، بينما تحفظ Google مفتاح توقيع التطبيق النهائي وتوقّع حزم التثبيت التي تصل للمستخدمين.[1]

## 2. ربط المفتاح بمشروع Android

أنشئ ملف `android/signing.properties` محلياً فقط، ولا ترفعه إلى مستودع عام:

```properties
storeFile=/مسار/آمن/rafiq-al-ustadh-upload.jks
storePassword=كلمة_مرور_المخزن
keyAlias=rafiq-upload
keyPassword=كلمة_مرور_المفتاح
```

ثم ابنِ حزمة النشر بالأمر التالي:

```bash
pnpm android:sync
cd android
./gradlew bundleRelease
```

الناتج هو `android/app/build/outputs/bundle/release/app-release.aab`، وهو الملف الذي يُرفع إلى Play Console. ملف AAB ليس للتثبيت المباشر على الهاتف؛ يستعمله Google Play لإنشاء ملفات APK المناسبة للأجهزة.

## 3. تنبيه خاص بالحزمة الحالية

الحزمة المجهزة حالياً تحمل المعرف `dz.messika.teacherassistant.latest` والإصدار `1.6.8` ورقم البناء `37`. إن كانت هذه هي **أول** حزمة لهذا المعرف في Play Console، يمكن تسجيلها في Play App Signing عند الرفع. أما إن كان رقم البناء `37` أو أعلى مرفوعاً من قبل لنفس المعرف، فيلزم رفع `versionCode` إلى رقم أكبر قبل إنشاء AAB جديد. ولا تنشئ Keystore جديداً لتحديث منشور قائم إلا بعد فهم مسار Play App Signing أو إعادة تعيين مفتاح الرفع.[1]

## 4. قائمة متطلبات Google Play Console

| البند | ما يلزم فعله |
|---|---|
| حساب المطوّر | أنشئ حساب Play Console، واربط ملف Google Payments، وأكمل التحقق من الهوية وبيانات الاتصال. الحساب الشخصي يتطلب الاسم والعنوان القانونيين والبريد ورقم الهاتف وبريد مطوّر ظاهر للمستخدمين.[2] |
| بيانات التطبيق | أضف اسم التطبيق، الوصف القصير والكامل، الفئة، بريد الدعم، أيقونة عالية الجودة، لقطات شاشة، ورسالة سياسة خصوصية عبر رابط HTTPS عام. |
| سياسة الخصوصية وData safety | أكمل نموذج **Data safety** بدقة، حتى إن كان التطبيق لا يجمع بيانات؛ يلزم رابط سياسة خصوصية. يجب تضمين ما قد تجمعه أو تشاركه مكتبات الطرف الثالث أيضاً.[3] |
| محتوى التطبيق | صرّح بوجود الإعلانات أو عدمها، والجمهور المستهدف، والتقييم العمري، وتعليمات الدخول للمراجع إن كانت هناك شاشة محمية، وأي أذونات حساسة.[4] |
| الحزمة | ارفع AAB موقّعاً، بمعرف حزمة ثابت ورقم بناء فريد أكبر من كل رقم رُفع سابقاً. |
| Android المستهدف | اعتباراً من 31 أغسطس 2026، يتطلب Google Play للتطبيقات والتحديثات الجديدة استهداف Android 16 / API 36 على الأقل.[5] |
| اختبار الحساب الشخصي الجديد | للحسابات الشخصية المنشأة بعد 13 نوفمبر 2023، يلزم اختبار مغلق فيه 12 مختبراً على الأقل مسجلين باستمرار مدة 14 يوماً قبل طلب الوصول إلى الإنتاج.[6] |

## 5. ترتيب الرفع المقترح

1. أنشئ التطبيق في Play Console بالمعرف نفسه `dz.messika.teacherassistant.latest`.
2. فعّل Play App Signing عند طلبه، واختر أن تحفظ Google مفتاح توقيع التطبيق أو اتبع مسار رفع مفتاحك بحذر.
3. ارفع ملف AAB إلى **Internal testing** أولاً وثبّته على هاتفين أو أكثر للتحقق من الإشعارات والتصدير وفتح ملفات PDF.
4. أكمل **Store listing** و**App content** و**Data safety** و**Content rating**.
5. إذا كان الحساب شخصياً جديداً، أنشئ **Closed testing**، وأضف 12 مختبراً، وانتظر 14 يوماً متصلة، ثم قدّم طلب الوصول إلى الإنتاج.[6]
6. بعد الموافقة، أنشئ إصدار **Production**، وارفع ملف AAB، ثم أرسله للمراجعة.

## المراجع

[1] [Android Developers — Sign your app](https://developer.android.com/studio/publish/app-signing)

[2] [Google Play Help — Required information to create a Play Console developer account](https://support.google.com/googleplay/android-developer/answer/13628312?hl=en)

[3] [Google Play Help — Provide information for Google Play's Data safety section](https://support.google.com/googleplay/android-developer/answer/10787469?hl=en)

[4] [Google Play Help — App content](https://support.google.com/googleplay/android-developer/answer/9859455?hl=en)

[5] [Android Developers — Target API level requirements for Google Play](https://developer.android.com/google/play/requirements/target-sdk)

[6] [Google Play Help — App testing requirements for new personal developer accounts](https://support.google.com/googleplay/android-developer/answer/14151465?hl=en)
