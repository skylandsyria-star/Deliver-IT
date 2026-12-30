# حزمة تحديث: صفحة الهبوط + إدارة الأسعار من لوحة المالك

هذه حزمة مستقلة تحتوي كل التعديلات المطلوبة فقط. لا تحذف أي ملف موجود على السيرفر، ولا تلمس قاعدة البيانات القديمة.

## ما الذي تحتويه الحزمة؟

- صفحة الهبوط الجديدة `src/landing/` وصورها `public/landing/`.
- صفحة «الخصوصية والشروط» `src/legal/` وربطها في `src/App.tsx`.
- شريط الحساب التجريبي `src/ui/TrialBar.tsx` ومنطق التجربة في `src/company/store.tsx` و`src/sync.ts` و`src/orders/store.tsx`.
- زر تثبيت التطبيق مع بديل iOS/المتصفح `src/ui/InstallApp.tsx`.
- إدارة الباقات والأسعار من لوحة المالك:
  - `server/schema.sql`: جدول `platform_settings` (يُنشأ تلقائياً عند إقلاع الخادم).
  - `server/companies.ts`: قراءة وحفظ الباقات.
  - `server/index.ts`: `GET /api/plans` و`PUT /api/owner/plans`.
  - `src/admin/AdminApp.tsx` و`src/admin/admin.css` و`src/admin/companies.ts`: تبويب «الباقات والأسعار».
- تعديلات تسجيل الدخول التجريبي `src/auth/` و`src/styles.css`.
- الشعارات المحدثة `public/brand/logo.png` و`public/brand/logo-dark.png`.

## الملفات

- `files/`: نسخة كاملة من الملفات المعدلة والجديدة بنفس مسارات المشروع.
- `landing-update.patch`: نفس التعديلات كملف Git patch (يشمل الصور).

## الطريقة 1: نسخ الملفات (الأسهل والآمنة)

على السيرفر، ادخل إلى مجلد التطبيق (مثلاً `/opt/deliverit`):

```bash
cd /opt/deliverit

# 1) نسخة احتياطية من الملفات الحالية فقط
mkdir -p backups/landing-update-$(date +%F)
cp -a server src public backups/landing-update-$(date +%F)/

# 2) نسخ ملفات التحديث فقط فوق المشروع (لا حذف)
cp -a /path/to/landing-update/files/. /opt/deliverit/

# 3) تثبيت الحزم إن لزم، ثم البناء
npm install
npm run build

# 4) إعادة تشغيل الخدمة
sudo systemctl restart deliverit
```

> استبدل `/path/to/landing-update` بمسار الحزمة على السيرفر.

## الطريقة 2: تطبيق Patch على Git

إذا كان المشروع على السيرفر مستودع Git نظيف:

```bash
cd /opt/deliverit
git apply --check --binary /path/to/landing-update/landing-update.patch
git apply --binary /path/to/landing-update/landing-update.patch
npm install
npm run build
sudo systemctl restart deliverit
```

إذا فشل `git apply --check` بسبب اختلاف بسيط في النسخة، استخدم الطريقة 1.

## قاعدة البيانات

- الجدول الجديد `platform_settings` يُنشأ تلقائياً عند إقلاع الخادم لأنه في `server/schema.sql` بصيغة `CREATE TABLE IF NOT EXISTS`.
- لا يوجد حذف أو تعديل لأي جدول قديم.
- إذا لم يُطبَّق المخطط تلقائياً، شغّل يدوياً:

```bash
psql "$DATABASE_URL" -f server/schema.sql
```

## التحقق بعد الرفع

```bash
curl -s http://127.0.0.1:8787/api/plans
```

يجب أن يعيد 5 باقات. ثم افتح الموقع وتأكد من:

- الصفحة الرئيسية تظهر للزائر.
- `/privacy` و`/terms` يفتحان صفحة «الخصوصية والشروط».
- صفحة الأسعار تعمل على الجوال (البطاقات لا تختفي عند النقر).
- الدخول التجريبي من `/login?demo=1` يعمل ويظهر شريط العدّاد.

## تعديل الأسعار من لوحة المالك

1. افتح `/administrator/` وسجّل دخول المالك.
2. اختر تبويب «الباقات والأسعار».
3. عدّل العنوان أو المدة أو السعر لأي باقة ثم احفظ.
4. الحفظ يحدّث جدول `platform_settings`، وصفحة الهبوط تقرأ الأسعار الجديدة من `/api/plans` تلقائياً.

الباقات الافتراضية:

| المعرف | الباقة | المدة | السعر الافتراضي |
| --- | --- | --- | --- |
| `month1` | باقة شهر واحد | 30 يوم | 2500 |
| `month3` | باقة 3 أشهر | 90 يوم | 6000 |
| `month6` | باقة 6 أشهر | 180 يوم | 10000 |
| `month9` | باقة 9 أشهر | 270 يوم | 14000 |
| `year1` | باقة سنة | 365 يوم | 20000 |

## الرجوع للنسخة السابقة

```bash
cd /opt/deliverit
cp -a backups/landing-update-YYYY-MM-DD/server/. server/
cp -a backups/landing-update-YYYY-MM-DD/src/. src/
cp -a backups/landing-update-YYYY-MM-DD/public/. public/
npm run build
sudo systemctl restart deliverit
```

## ملاحظات مهمة

- لا ترفع `.env` ولا `node_modules` ولا `dist` إلى GitHub.
- الحزمة لا تحتوي أسراراً أو كلمات مرور إنتاجية.
- الحساب التجريبي يعمل في المتصفح فقط لمدة 30 دقيقة، ولا يحفظ بياناته على الخادم.
