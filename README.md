# White Rose Clinic

سامانه تحت وب مدیریت کلینیک بر پایه Cloudflare Workers و Cloudflare D1؛ رابط فارسی و راست‌چین، مبالغ ریالی و نمایش تاریخ شمسی.

> **وضعیت:** نسخه توسعه‌ای روی شاخه `feature/white-rose-clinic-v1`. تست‌های CI تا commitهای تأییدشده در GitHub Actions اجرا می‌شوند. Migrationهای کلینیک هنوز روی D1 اصلی اجرا نشده‌اند و Worker جدید نیز در محیط اصلی deploy نشده است. پیش از استفاده واقعی، مراحل استقرار و آزمون محیط staging را انجام دهید.

## قابلیت‌ها

- ورود امن با رمز هش‌شده PBKDF2-SHA256، نشست‌های توکنی و خروج از نشست
- محدودسازی تلاش‌های ناموفق ورود بر اساس IP هش‌شده
- راه‌اندازی اولیه با کلید محرمانه و انتخاب رمز قوی مدیر توسط مالک سامانه
- مدیریت کاربران، نقش مدیر/کارمند و مجوزهای جزئی
- مدیریت مراجعه‌کنندگان، خدمات، پزشکان و اپراتورها
- تعریف کمیسیون پیش‌فرض و نرخ اختصاصی برای هر خدمت و ارائه‌دهنده
- صدور فاکتور با تخفیف ردیف و تخفیف کلی، ثبت snapshot اطلاعات و جلوگیری از ثبت تکراری درخواست
- شماره فاکتور بر اساس سال شمسی
- ثبت هزینه و داشبورد درآمد، هزینه و کمیسیون
- گزارش کمیسیون پزشکان و اپراتورها
- ثبت رویدادهای حسابرسی برای عملیات اصلی
- رابط واکنش‌گرا و PWA؛ فقط پوسته ثابت برنامه آفلاین cache می‌شود و پاسخ‌های API و داده‌های خصوصی cache نمی‌شوند

## قواعد داده

- واحد پول در پایگاه داده و API: ریال (عدد صحیح؛ بدون اعشار)
- تاریخ ذخیره‌شده: میلادی ISO با قالب `YYYY-MM-DD`
- شماره‌گذاری فاکتور: سال شمسی + شمارنده ترتیبی
- فاکتور و ردیف‌های آن پس از ثبت قطعی immutable هستند.
- داده نمونه یا حساب/فاکتور پیش‌فرض ایجاد نمی‌شود.
- کلید idempotency برای جلوگیری از تکرار صدور فاکتور الزامی است.

## فناوری و ساختار

- Cloudflare Workers (ES modules)
- Cloudflare D1 / SQLite
- رابط وب HTML/CSS/JavaScript بدون فریم‌ورک
- PWA service worker برای cache محدود پوسته

ساختار اصلی:

- `src/index.js` — Worker و API
- `public/index.html` — رابط کاربری فارسی
- `public/manifest.webmanifest` — مشخصات نصب PWA
- `public/sw.js` — cache پوسته ثابت
- `public/icon.svg` — نشان برنامه
- `migrations/0001_init.sql` و `0002_ledger.sql` — ساختار پایه Rose Finance
- `migrations/0003_white_rose_clinic.sql` — جداول کلینیک
- `migrations/0004_clinic_login_protection.sql` — ذخیره وضعیت محدودسازی ورود
- `tests/` — آزمون‌های schema، محدودیت‌ها و JavaScript رابط

## API

تمام مسیرها به‌جز `GET /api/health` و `POST /api/auth/login` و `POST /api/setup` به نشست معتبر نیاز دارند. هدر نشست:

```http
Authorization: Bearer <session-token>
```

| متد | مسیر | کاربرد |
|---|---|---|
| GET | `/api/health` | وضعیت Worker و وجود binding پایگاه داده |
| POST | `/api/setup` | ایجاد مدیر اولیه، فقط یک‌بار و با BOOTSTRAP_SECRET |
| POST | `/api/auth/login` | ورود و دریافت نشست |
| POST | `/api/auth/logout` | ابطال نشست جاری |
| POST | `/api/auth/password` | تغییر رمز عبور |
| GET / POST | `/api/customers` | فهرست / ایجاد مراجعه‌کننده |
| GET / POST | `/api/services` | فهرست / ایجاد خدمت |
| GET / POST | `/api/doctors` | فهرست / ایجاد پزشک |
| GET / POST | `/api/operators` | فهرست / ایجاد اپراتور |
| GET / POST | `/api/commission-rates` | فهرست / ثبت نرخ اختصاصی کمیسیون |
| GET / POST | `/api/invoices` | فهرست / صدور فاکتور |
| GET | `/api/invoices/:id` | جزئیات فاکتور |
| GET / POST | `/api/expenses` | فهرست / ثبت هزینه |
| GET | `/api/dashboard` | شاخص‌های مالی |
| GET | `/api/admin/commissions/doctors` | گزارش کمیسیون پزشکان؛ مدیر |
| GET | `/api/admin/commissions/operators` | گزارش کمیسیون اپراتورها؛ مدیر |
| GET / POST | `/api/admin/users` | فهرست / ایجاد کاربر؛ مدیر |

مجوزهای کارمند در قالب `resource.read` و `resource.write` تعریف می‌شوند؛ مانند `customers.read`, `invoices.write`, `expenses.read` و `financial.reports`. مدیر همه مجوزها را دارد. مسیرهای مدیریتی صرفاً برای نقش مدیر در دسترس هستند.

## راه‌اندازی توسعه محلی

پیش‌نیاز: Node.js 22 یا جدیدتر، npm و دسترسی Cloudflare برای ساخت D1.

```bash
npm install
npm run db:local
npm run dev
```

برای اتصال به D1 واقعی، مقادیر `database_name` و `database_id` در `wrangler.toml` باید متعلق به محیط مقصد باشند. پیش از اجرای هر migration روی پایگاه داده اصلی، از D1 نسخه پشتیبان بگیرید و migrationها را ابتدا در staging اجرا و بررسی کنید.

## راه‌اندازی امن مدیر اولیه

1. یک مقدار تصادفی و طولانی برای secret بسازید و فقط در Worker ثبت کنید:

```bash
openssl rand -hex 32
npx wrangler secret put BOOTSTRAP_SECRET
```

2. پس از اعمال migrationهای کلینیک در محیط آزمایشی، endpoint راه‌اندازی را فقط یک‌بار فراخوانی کنید. مقدار secret و رمز قوی مدیر را در shell environment قرار دهید؛ آن‌ها را در Git یا فایل‌های عمومی ننویسید.

نمونه درخواست:

```bash
curl -X POST "https://YOUR-WORKER-DOMAIN/api/setup" \
  -H "content-type: application/json" \
  -d "{\"bootstrap_secret\":\"$BOOTSTRAP_SECRET\",\"username\":\"clinicadmin\",\"display_name\":\"مدیر کلینیک\",\"password\":\"$INITIAL_ADMIN_PASSWORD\"}"
```

رمز اولیه باید حداقل ۱۲ نویسه داشته باشد. endpoint پس از ایجاد اولین کاربر دیگر قابل استفاده نیست. پس از راه‌اندازی، secret را از محیط اجرایی/فرایندهای موقت حذف کنید؛ secret را در کد یا UI قرار ندهید.

## آزمون‌ها

CI در GitHub Actions این موارد را بررسی می‌کند:

- syntax فایل Worker با `node --check`
- syntax اسکریپت‌های رابط و service worker
- معتبر بودن manifest و نبود cache برای مسیرهای API
- ساخت schema و محدودیت‌های SQLite با آزمون‌های Python

این آزمون‌ها جایگزین تست یکپارچه روی D1 واقعی، آزمون امنیتی مستقل، تست پشتیبان‌گیری و آزمون پذیرش کاربر نیستند.

## موارد باقی‌مانده برای بهره‌برداری واقعی

- اجرای migrationها در staging و آزمون API با D1 واقعی
- استقرار آزمایشی Worker و آزمون کامل مرورگر/موبایل
- تهیه و آزمایش فرایند backup/restore برای D1
- بازبینی امنیتی مستقل، به‌ویژه سیاست نشست، محدودسازی ورود، مجوزها و ثبت audit
- مدیریت کامل چرخه عمر کاربران (ویرایش مجوز، غیرفعال‌سازی و ابطال نشست‌ها)
- گردش کار اصلاح فاکتور از طریق سند اصلاحی؛ فاکتورهای قطعی قابل ویرایش نیستند
- خروجی PDF/Excel، چاپ فاکتور، پرداخت‌های چندگانه، صندوق/بانک و گزارش‌های تفصیلی
- سیاست نگهداری داده، حریم خصوصی و دسترسی پرسنل

تا تکمیل این موارد، از ورود اطلاعات واقعی بیماران و اطلاعات مالی حساس در محیط تولید خودداری کنید.
