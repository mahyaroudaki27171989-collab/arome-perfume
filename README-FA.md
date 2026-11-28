# Arôme — Cloudflare Worker + Telegram Bot

نام Worker در تنظیمات روی `arome` قرار داده شده تا با آدرس فعلی `arome....workers.dev` هماهنگ باشد. اگر نام Worker در داشبورد چیز دیگری است، قبل از Deploy مقدار `name` در `wrangler.toml` را مطابق نام واقعی Worker تغییر بده.\n\nاین نسخه طراحی فعلی سایت را نگه می‌دارد و یک Worker برای Telegram Bot API اضافه می‌کند.

## امکانات ربات
- پاسخ به `/start` و `/help`
- انتخاب حال‌وهوای عطر با دکمه‌های تلگرام
- انتخاب خانواده رایحه و دریافت ایده اولیه
- بررسی Secret تلگرام برای درخواست‌های Webhook
- صفحه راه‌اندازی امن در `/setup.html`

## فایل‌های لازم
- `worker.js`: کد Worker و Webhook
- `wrangler.toml`: تنظیمات Deploy و Static Assets
- `public/`: فایل‌های سایت و صفحه راه‌اندازی

## راه‌اندازی در Cloudflare
در تنظیمات Worker، بخش **Settings → Variables and Secrets → Production** سه مورد زیر را با نوع **Secret** اضافه کن:
1. `TELEGRAM_BOT_TOKEN` — توکن رباتی که از BotFather گرفته‌ای
2. `WEBHOOK_SECRET` — یک رشته محرمانه که فقط از حروف انگلیسی و عدد و `_` یا `-` تشکیل شده باشد (حداقل 32 کاراکتر)
3. `SETUP_SECRET` — یک رشته محرمانه جداگانه و قوی (حداقل 32 کاراکتر)

مقادیر این سه Secret را با هم یکی نگذار و آن‌ها را برای کسی ارسال نکن.

سپس Deploy را با `npx wrangler deploy` انجام بده. پس از Deploy:
1. آدرس `https://YOUR-WORKER-DOMAIN/setup.html` را باز کن.
2. مقدار `SETUP_SECRET` را در فرم وارد و دکمه اتصال را بزن.
3. باید پیام موفقیت ثبت Webhook را ببینی.
4. در تلگرام به ربات خودت `/start` بفرست.

## تست
- `https://YOUR-WORKER-DOMAIN/health` باید JSON با `ok: true` برگرداند.
- صفحه اصلی باید مثل قبل نمایش داده شود.
- صفحه `/setup.html` برای ثبت Webhook است.

## نکات
- توکن ربات را داخل کد، GitHub، فایل HTML یا چت قرار نده؛ فقط به‌عنوان Secret در Cloudflare ذخیره کن.
- این نسخه یک ربات راهنمای اولیه است؛ پیشنهادهای رایحه از پیش تعریف‌شده‌اند و هوش مصنوعی واقعی، سفارش، پرداخت یا ذخیره‌سازی کاربران ندارد.
- پس از ثبت موفق Webhook، برای امنیت بیشتر می‌توانی `SETUP_SECRET` را از تنظیمات Cloudflare حذف کنی؛ اما در این صورت صفحه راه‌اندازی دوباره کار نخواهد کرد. اگر قصد ثبت مجدد Webhook نداری، حذفش کن.
