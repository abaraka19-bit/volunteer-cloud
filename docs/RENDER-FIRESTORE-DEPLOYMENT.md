# إعداد Render و Google Cloud Firestore — V2.1
ملاحظة: هذا مسار بديل للمزود المذكور في التكليف؛ يلزم موافقة المدرّسة على استخدام Render للحوسبة. لا تدّع تشغيل أي جزء سحابي قبل اختباره.

## 1. Firebase
- افتح https://console.firebase.google.com/ وسجّل بحساب Google الخاص بك.
- Create a project، اسم volunteer-cloud، تعطيل Google Analytics اختياري. لا تختَر ترقية Blaze. تأكد من Spark (مجاني).
- من Build > Firestore Database > Create database: اختر Standard edition، قاعدة (default)، منطقة متاحة مناسبة، واختر Production mode (القواعد تمنع الوصول المباشر من الويب). لا تفعّل public test mode. 
- انتظر إلى أن تظهر Data Explorer. لا تضف بيانات يدويًا: الكود يضيف 50 سجلًا عند التشغيل الأول.
- Settings > Project settings > General: انسخ Project ID. من Service accounts > Firebase Admin SDK > Generate new private key: نزّل الملف الخاص بك واحفظه بسرية.
- الأفضل في تطبيق إنتاجي إنشاء Service Account خاص محدود بصلاحية Cloud Datastore User ومفتاح مؤقت أو Workload Identity Federation؛ المفتاح الافتراضي من Firebase واسع الصلاحيات. لا ترسل JSON لمحادثة ولا تضعه بالمستودع أو الصور، ولا تستخدمه خارج المشروع المدرسي.

## 2. Render
- افتح https://dashboard.render.com/ ثم خدمة volunteer-cloud الموجودة.
- Environment > Secret Files > Add file، اكتب الاسم firebase-service-account.json والصق محتوى ملف JSON الذي نزلته من Firebase مباشرةً إلى Render. ليس GitHub وليس Chat.
- Environment Variables:
  - STORAGE = firestore
  - NODE_ENV = production
  - FIRESTORE_PROJECT_ID = Project ID الحقيقي من Firebase
  - GOOGLE_APPLICATION_CREDENTIALS = /etc/secrets/firebase-service-account.json
  - COORDINATOR_KEY = مفتاح عشوائي طويل جديد (لا تستخدم القيمة القديمة المكشوفة)
  - VOLUNTEER_KEY = مفتاح عشوائي طويل مستقل
  - BACKUP_KEY = مفتاح عشوائي طويل مستقل؛ احتفظ به لاستعادة النسخ، ولا تشاركه. يمكن توليد كل مفتاح عشوائيًا بأمر محلي: node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))" (مرة لكل مفتاح)، أو باستخدام مولد مفاتيح Render إن وجد.
- اترك PORT لـ Render، وتحقق أن Build Command هو npm install وأن Start Command هو npm start. استعمل Node LTS 22 أو 24.
- احفظ إعدادات البيئة دون نشر قبل رفع جميع ملفات V2.1 إذا أمكن. لا تمسح الخدمة الحالية.

## 3. GitHub
- افتح المستودع الأصلي https://github.com/abaraka19-bit/volunteer-cloud. فك ضغط volunteer-cloud-render.zip.
- ارفع الملفات والمجلدات داخل الأرشيف إلى جذر الفرع main بحيث يحل server.js وREADME.md وpackage.json وpublic/index.html محل النسخ الأقدم، مع إضافة storage.js وseed.js وpublic/app.js وpublic/style.css وdocs وscripts وtest و.github/workflows/backup.yml.
- ملفات .env الفعلية وملفات مفاتيح Firebase وبيانات التشغيل ممنوعة من GitHub. راجع الملفات قبل commit.
- لا تنس .github/workflows/backup.yml. إذا لم يتم تحميل المجلد المخفي من المتصفح، أنشئ الملف في GitHub باستخدام Add file > Create new file واكتب المسار الكامل ثم الصق محتوى الملف.
- عند تحديث main يبدأ Render بالنشر تلقائيًا إذا Auto-Deploy مفعّل، وإلا Manual Deploy > Deploy latest commit. افحص السجل حتى يظهر نجاح التشغيل.
- افحص رابط التطبيق الحالي ورابط /api/needs?pageSize=50. يجب أن تكون total=50 في قاعدة جديدة. في Firebase Data، تظهر needs (50)، metadata (marker واحد) وvolunteers بعد أول تسجيل.
- تحقق من عمليات CRUD و401/403، وسجّل متطوعًا برمز تجريبي وهمي؛ تأكد أن البيانات تبقى بعد إعادة تشغيل التطبيق.

## 4. النسخ الاحتياطي المجدول (ميزة إضافية)
- GitHub Repository > Settings > Secrets and variables > Actions > New repository secret: Name BACKUP_KEY، Value نفس المفتاح الاحتياطي المستقل المستخدم في Render. لا تضعه في Variables العامة ولا الكود. يمكنك إضافة Repository variable باسم VOLUNTEER_APP_URL بقيمة الرابط الحقيقي المنشور (الافتراضي هو الرابط القديم في السكربت).
- Actions > Encrypted database backup > Run workflow. هذا تشغيل تجريبي فورًا. يجب أن تظهر علامة نجاح وartifact مشفر.
- الجدولة اليومية موجودة في workflow عند 03:19 UTC، لكن GitHub قد يؤخر التشغيل المجدول ولا يضمن وقتًا دقيقًا. تأكد من نجاح تشغيل مجدول فعلي عند توفر الوقت، واحفظ لقطات الإعداد والنتيجة.
- النسخة تحتوي سجلات تجريبية فقط، ومشفرة بـ AES-256-GCM مع مفتاح مشتق باستخدام scrypt. لا تخزن النص الأصلي في artifact. الاحتفاظ لمدة 7 أيام حسب الإعداد.
- للاستعادة، نزّل ZIP الخاص بالـartifact، فك ضغطه، ثم نفذ محليًا BACKUP_KEY عبر متغير بيئة، node scripts/decrypt-backup.js volunteer.backup.enc restored.json. راجع الحقول قبل أي استيراد فعلي. لا ترفع decrypted output إلى GitHub. الاستعادة إلى قاعدة حية غير مؤتمتة، واختبارها على السحابة مطلوب قبل أي ادعاء.
- ملاحظة: هذا نسخ احتياطي تلقائي يديره التطبيق عبر أدوات السحابة، وليس Google Firestore Managed Backups. يحتاج موافقة المدرّسة إذا كانت تريد ميزة مقدمة من مزود الاستضافة نفسه.

## 5. المراقبة والتكلفة
- Firestore Database > Usage: لقطة تعرض القراءة والكتابة والتخزين. Render > Metrics/Logs/Usage: لقطة للطلبات/الأخطاء أو منحنيات الذاكرة والمعالج المتاحة.
- خطة Firebase Spark المجانية توفر حصة محدودة (لا تُفعّل Blaze). Render Free يخضع للحدود ويمكن أن يتوقف أثناء الخمول. لا يوجد ضمان 10000 مستخدم متزامن.
- ميزانية Google Cloud Billing لها متطلبات حساب فوترة وقد لا تتوفر في Spark. وثّق حدود الخطة المجانية بوضوح وأبلغ المدرّسة بهذا القيد، لا تدّع إعداد تنبيه ميزانية إذا لم يمكن تفعيله. لو طلبت المدرّسة تنبيهًا على الخطة المجانية بدقة، نراجع البديل المقبول معها.
- Google Cloud pricing calculator: https://cloud.google.com/products/calculator ، وقارن استخدام Firestore لـ100 و10,000 مستخدم بافتراضات واضحة مع تكلفة استضافة Render من صفحة الأسعار: https://render.com/pricing. لا تضع أرقامًا بلا حاسبة/سعر موثق، ولا تعتبر الخطة المجانية مناسبة لأي حمل كبير بلا اختبار.

## مصادر رسمية
- Firestore free quota: https://firebase.google.com/docs/firestore/pricing
- Monitoring: https://firebase.google.com/docs/firestore/quotas
- Firebase Admin credentials: https://firebase.google.com/docs/admin/setup
- Render environment: https://render.com/docs/configure-environment-variables
- Render free tier: https://render.com/docs/free
- GitHub Actions schedules: https://docs.github.com/en/actions/using-workflows/events-that-trigger-workflows#schedule
