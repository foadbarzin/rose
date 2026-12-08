# White Rose Clinic

سامانه مستقل مدیریت مالی و عملیاتی کلینیک بر پایه Cloudflare Workers و D1؛ رابط فارسی و راست‌چین، مبالغ ریالی و شماره‌گذاری فاکتور بر اساس سال شمسی.

## وضعیت نسخه 1.0.0

- ساختار دیتابیس جدید فقط شامل جداول کلینیک است؛ جداول حسابداری Rose Finance از Migrationهای فعال حذف شده‌اند.
- Worker جدید با نام `white-rose-clinic` و دیتابیس مستقل `white-rose-clinic-db` اجرا می‌شود.
- دیتابیس قبلی `rose-finance-db` و Worker قبلی عمداً دست‌نخورده نگه داشته شده‌اند تا بعد از تأیید نسخه جدید، درباره حذف نهایی آن‌ها تصمیم‌گیری شود.
- هیچ داده نمونه یا مدیر پیش‌فرض ایجاد نمی‌شود؛ مدیر اصلی با فرم راه‌اندازی و secret یک‌بارمصرف ساخته می‌شود.

## قابلیت‌ها

- ورود و خروج، نشست‌های توکنی، هش رمز PBKDF2-SHA256 و محدودسازی تلاش‌های ورود
- ایجاد امن مدیر اولیه با رمز انتخابی مالک
- نقش مدیر و کارمند و مجوزهای جزئی
- مدیریت مراجعین، خدمات، پزشکان و اپراتورها
- نرخ کمیسیون پیش‌فرض و اختصاصی خدمت/ارائه‌دهنده
- صدور فاکتور، تخفیف ردیف و کلی، تاریخ ISO و شماره‌گذاری شمسی
- فهرست و جزئیات فاکتور، ثبت immutable و idempotency
- ثبت هزینه، داشبورد و گزارش کمیسیون
- نوبت‌دهی و جلوگیری از تداخل رزرو پزشک، اپراتور، اتاق و دستگاه
- پروفایل پزشکی، یادداشت بالینی و رضایت‌نامه‌های تفکیک‌شده
- برنامه درمان و جلسات، انبار بچ‌محور و گردش مواد مصرفی
- مدیریت اتاق/تجهیزات، تأمین‌کنندگان و پرداخت چندگانه
- ثبت مشاهده و تغییر پرونده بالینی در رویدادهای حسابرسی
- رویدادهای حسابرسی
- PWA و cache محدود پوسته؛ اطلاعات API و داده‌های خصوصی cache نمی‌شوند.

## فناوری

- Cloudflare Workers (ES modules)
- Cloudflare D1 / SQLite
- JavaScript، HTML و CSS با رابط RTL
- PWA service worker

## ساختار پوشه‌ها

- `src/index.js` — Worker و API
- `src/assets.js` — نسخه bundle شده رابط، manifest، service worker و آیکن برای deploy مستقیم Worker
- `public/index.html` — منبع رابط کاربری
- `public/manifest.webmanifest` — مشخصات نصب PWA
- `public/sw.js` — cache پوسته ثابت
- `public/icon.svg` — آیکن
- `migrations/0001_clinic.sql` — schema مستقل کلینیک
- `tests/check_clinic_schema.py` — آزمون schema و invariants
- `tests/check_frontend.py` — آزمون syntax و ساختار رابط

## قواعد داده

- واحد پول: ریال و عدد صحیح
- تاریخ در پایگاه داده: میلادی ISO با قالب `YYYY-MM-DD`
- شماره فاکتور: سال شمسی و شمارنده ترتیبی
- فاکتور و ردیف‌های آن پس از ثبت قطعی قابل ویرایش یا حذف نیستند.
- داده نمونه و حساب/فاکتور پیش‌فرض ساخته نمی‌شود.

## مسیرهای API

به‌جز health، ورود و راه‌اندازی اولیه، سایر مسیرها به نشست معتبر نیاز دارند:

| متد | مسیر | شرح |
|---|---|---|
| GET | `/api/health` | سلامت Worker |
| POST | `/api/setup` | ایجاد مدیر اصلی، فقط یک‌بار |
| POST | `/api/auth/login` | ورود |
| POST | `/api/auth/logout` | خروج |
| POST | `/api/auth/password` | تغییر رمز |
| GET / POST | `/api/customers` | مراجعین |
| GET / POST | `/api/services` | خدمات |
| GET / POST | `/api/doctors` | پزشکان |
| GET / POST | `/api/operators` | اپراتورها |
| GET / POST | `/api/commission-rates` | تعرفه کمیسیون |
| GET / POST | `/api/invoices` | فاکتورها |
| GET | `/api/invoices/:id` | جزئیات فاکتور |
| GET / POST | `/api/expenses` | هزینه‌ها |
| GET | `/api/dashboard` | داشبورد مالی |
| GET | `/api/admin/commissions/doctors` | گزارش کمیسیون پزشکان |
| GET | `/api/admin/commissions/operators` | گزارش کمیسیون اپراتورها |
| GET / POST | `/api/admin/users` | کاربران سامانه |
| GET / POST | `/api/appointments` | نوبت‌دهی |
| GET / POST | `/api/medical-profiles` | پروفایل پزشکی |
| GET / POST | `/api/clinical-notes` | یادداشت بالینی |
| GET / POST | `/api/consents` | رضایت‌نامه‌ها |
| GET / POST | `/api/treatment-plans` | برنامه درمان |
| GET / POST | `/api/treatment-sessions` | جلسات درمان |
| GET / POST | `/api/inventory/items` | کالاهای انبار |
| GET / POST | `/api/inventory/batches` | بچ و رسید انبار |
| GET / POST | `/api/inventory/movements` | گردش موجودی |
| GET / POST | `/api/suppliers` | تأمین‌کنندگان |
| GET / POST | `/api/rooms` | اتاق‌ها |
| GET / POST | `/api/equipment` | تجهیزات |
| GET / POST | `/api/payments` | پرداخت‌های فاکتور |

## توسعه محلی

پیش‌نیاز: Node.js 22 و npm.

```bash
npm install
npm run db:local
npm run dev
```

`wrangler.toml` به دیتابیس جدید متصل است. برای استقرار از دستور زیر استفاده کنید:

```bash
npm run deploy
```

## راه‌اندازی مدیر اصلی

در محیط Worker مقدار secret با نام `BOOTSTRAP_SECRET` تنظیم شده است. در صفحه اصلی، «راه‌اندازی اولیه مدیر سامانه» را باز کنید و secret یک‌بارمصرف را همراه نام کاربری، نام نمایشی و رمز قوی وارد کنید. رمز باید حداقل ۱۲ نویسه باشد. پس از ساخت اولین مدیر، endpoint راه‌اندازی دیگر قابل استفاده نیست.

## آزمون‌ها

GitHub Actions بررسی می‌کند:
- syntax فایل‌های Worker و فرانت‌اند
- معتبر بودن manifest و service worker
- وجود تمام جداول کلینیک و نبود جداول legacy finance
- محدودیت‌های یکتایی، روابط، immutable invoices و گزارش مالی

## موارد تکمیلی پیش از استفاده روزمره

- تکمیل مدیریت کاربران (ویرایش، غیرفعال‌سازی و ابطال نشست‌ها)
- پرداخت‌های چندگانه، صندوق و تطبیق بانکی
- گردش کار اصلاحی برای فاکتور قطعی
- چاپ و خروجی PDF/Excel
- آزمون پذیرش، بررسی امنیتی مستقل و تمرین backup/restore
- سیاست نگهداری داده و حریم خصوصی

تا تکمیل آزمون‌های پذیرش و پشتیبان‌گیری، از واردکردن اطلاعات حساس بیماران در محیط عملیاتی خودداری کنید.
