# DnsAlpha

پنل وب مدیریت DNS بازی، به همراه API برای اپ اندروید.

از پنل، DNSها و کاربران را مدیریت می‌کنی. اپ اندروید (مرحلهٔ بعد) با کد نصب و توکن به همین سرور وصل می‌شود و فهرست DNS فعال را می‌گیرد تا کاربر روی دستگاه تنظیمش کند.

## داخل پنل

- خانه: تعداد DNS فعال، کاربران، آنلاین ۲۴ ساعت، میانگین پینگ
- سرورهای DNS: افزودن، ویرایش، روشن/خاموش، حذف
- کاربران اپ: ساخت حساب، مسدود کردن، طرح رایگان/پرو، DNS اختصاصی، رمز تازه
- فعالیت: ضربان پینگ که اپ می‌فرستد
- تنظیمات: کد نصب، اعلان، حالت تعمیر، حداقل نسخه، DNS پیش‌فرض، قرارداد API

ورود مدیر با ایمیل و رمز است. گوگل و ایکس هم هست.

## API اندروید

همه زیر `/api/v1` هستند. بدنه JSON است.

| روش | مسیر | کار |
| --- | --- | --- |
| GET | `/api/v1/health` | سلامت سرور، بدون توکن |
| POST | `/api/v1/register` | ثبت‌نام با `install_code` |
| POST | `/api/v1/login` | ورود و گرفتن `token` |
| GET | `/api/v1/bootstrap` | کاربر، تنظیمات، DNSهای فعال |
| POST | `/api/v1/select` | `{ "dns_id": "..." }` |
| POST | `/api/v1/heartbeat` | `ping_ms`, `dns_id`, `game`, `network`, `app_version` |
| POST | `/api/v1/logout` | باطل کردن توکن |

بعد از ورود:

```http
Authorization: Bearer TOKEN
```

نمونهٔ ثبت‌نام:

```json
{
  "install_code": "کد ۸ حرفی تنظیمات",
  "username": "player1",
  "password": "a-long-password",
  "display_name": "پلیر",
  "device_name": "Pixel 8"
}
```

رمز کاربران با scrypt ذخیره می‌شود. توکن فقط به شکل درهم در دیتابیس می‌ماند.

## اجرا روی سرور مجازی

نیاز: Docker، یا Node.js 22 به‌علاوه Postgres 16.

قبل از بالا آوردن، رمز دیتابیس و `BETTER_AUTH_SECRET` را در `docker-compose.yml` عوض کن. هر دو جا (سرویس db و `DATABASE_URL`) باید یکی باشند. `BETTER_AUTH_URL` را هم بگذار روی آدرس عمومی پنل، مثلاً `https://dns.example.com`.

```bash
docker compose up -d --build
```

پنل روی پورت 8080 گوش می‌دهد. جلوی آن nginx با HTTPS بگذار تا اپ اندروید به یک آدرس امن وصل شود.

### بدون Docker برای خود اپ

فقط Postgres را بالا بیاور، بعد:

```bash
npm install
export DATABASE_URL=postgres://dnsalpha:PASSWORD@127.0.0.1:5432/dnsalpha
export BETTER_AUTH_SECRET="$(openssl rand -base64 32)"
export BETTER_AUTH_URL=https://your-domain
export HOST=0.0.0.0
export PORT=8080
npm run build:vps
npm run db:migrate
node .output/server/index.mjs
```

`build:vps` خروجی Node می‌سازد. `npm run build` معمولی برای میزبان Vercel است و روی سرور مجازی از آن استفاده نکن.

اولین بار در `/login` یک حساب مدیر بساز. DNSهای نمونه (شکن، کلادفلر، گوگل، کواد۹) را ویرایش یا حذف کن. کد نصب را برای اپ نگه دار.
