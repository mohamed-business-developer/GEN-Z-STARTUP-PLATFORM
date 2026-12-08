# GEN-Z STARTUP Backend API

سيرفر Express + TypeScript مع PostgreSQL يخدم كلاً من الموقع العام (`web/`) ونظام إدارة المجتمع (`admin/`).

## الإعداد والتشغيل

1. انسخ `.env.example` إلى `.env` وأضف رابط قاعدة بيانات PostgreSQL (`DATABASE_URL` من Neon أو Supabase) ومفتاح `ADMIN_JWT_SECRET`.
2. ثبّت الحزم وأنشئ الجداول وحساب الإدارة:

```bash
npm install
npm run db:init
npm run seed:admin
npm run dev
```

## المسارات الأساسية

- `GET /health` — فحص حالة السيرفر (أضف `?db=1` لفحص الاتصال بقاعدة البيانات)
- `POST /api/public/register` — تسجيل عضو جديد وإرجاع رابط الدعوة
- `POST /api/auth/login` — تسجيل دخول الإدارة وإرجاع JWT
- `GET /api/auth/me` — التحقق من الجلسة الحالية (محمي)
- `GET /api/admin/members` — عرض الأعضاء مع بحث وفلترة حسب المرحلة والحالة (محمي)
- `PATCH /api/admin/members/:id/status` — تحديث حالة العضو (`new` | `approved` | `rejected`) (محمي)
- `DELETE /api/admin/members/:id` — حذف سجل عضو (محمي)
