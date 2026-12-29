# تجهيز الإنتاج: Nginx + HTTPS

## من مسؤول عن ماذا؟

- **من طرفنا (جاهز في هذا المجلد):** إعداد Nginx، إعدادات التطبيق الآمنة، ملف `.env` الإنتاجي، وخدمة systemd لتشغيل التطبيق.
- **من طرف السيرفر:** نطاق (Domain) يشير إلى IP السيرفر، فتح المنفذين 80 و443، تثبيت Nginx، وإصدار شهادة SSL (Let's Encrypt مجاناً)، وتثبيت Node.js وPostgreSQL.

## خطوات النشر على السيرفر (لينكس)

1. **تجربة Nginx:** ثبّت Nginx ثم انسخ الإعداد:
   ```bash
   sudo apt install nginx certbot
   sudo mkdir -p /var/www/certbot
   sudo cp deploy/nginx/deliverit.conf /etc/nginx/sites-available/deliverit.conf
   sudo sed -i 's/YOUR_DOMAIN/your-domain.com/g' /etc/nginx/sites-available/deliverit.conf
   ```
2. **الشهادة أولاً (قبل تفعيل كتلة 443):** أصدر الشهادة بالأمر:
   ```bash
   sudo certbot certonly --webroot -w /var/www/certbot -d your-domain.com
   ```
   بعد نجاحها فعّل الموقع:
   ```bash
   sudo ln -s /etc/nginx/sites-available/deliverit.conf /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   ```
   التجديد تلقائي عبر مؤقّت certbot.
3. **التطبيق:** انسخ المشروع إلى `/opt/deliverit` ثم:
   ```bash
   npm install
   npm run build
   cp deploy/env.production.example .env   # عدّل DATABASE_URL
   ```
4. **التشغيل الدائم:** انسخ `deploy/deliverit.service` إلى `/etc/systemd/system/` ثم:
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now deliverit
   ```
   عدّل مسار `node` و`User` داخل الخدمة حسب السيرفر.
5. **قاعدة البيانات:** إمّا PostgreSQL على السيرفر نفسه، أو خدمة PostgreSQL مُدارة وتضع رابطها في `DATABASE_URL`.

## ملاحظات

- التطبيق يستمع على `127.0.0.1:8787` فقط، أي لا يمكن الوصول إليه إلا عبر Nginx.
- مع `COOKIE_SECURE=true` تصبح كوكي الجلسة لـ HTTPS فقط، ويُضاف رأس HSTS تلقائياً.
- مع `TRUST_PROXY=1` يقرأ التطبيق IP الزائر الحقيقي من رؤوس Nginx، فيعمل حدّ محاولات الدخول بدقة.
- مع وجود HTTPS و manifest و service worker، يعمل زر «تنزيل التطبيق» على الجوال واللابتوب.
- لفحص الإعداد محلياً: `nginx -t -c /path/to/deliverit.conf` ثم تشغيله وتجربة `curl -k https://127.0.0.1/`.
