# GEN-Z-STARTUP-PLATFORM

مشروع مجتمع رواد الأعمال الشباب مقسّم إلى 3 مجلدات مستقلة:

- [`web/`](./web): الموقع العام لتعريف المجتمع وتسجيل رواد الأعمال (`Next.js + Tailwind CSS` — المنفذ الافتراضي `3000`).
- [`admin/`](./admin): نظام إدارة المجتمع لمتابعة الأعضاء والبحث والفلترة وتحديث الحالات (`Next.js + Tailwind CSS` — المنفذ الافتراضي `3001`).
- [`backend/`](./backend): السيرفر الموحّد (`Node.js + Express + TypeScript + PostgreSQL`) الذي يخدم كلاً من `web` و `admin` (المنفذ الافتراضي `4000`).

## خطوات التشغيل بالترتيب

### 1. تجهيز وتشغيل `backend/`
```bash
cd backend
cp .env.example .env
# أضف DATABASE_URL (من Neon أو Supabase) و ADMIN_JWT_SECRET و COMMUNITY_INVITE_URL
npm install
npm run db:init
npm run seed:admin
npm run dev
```

### 2. تشغيل الموقع العام `web/`
```bash
cd web
cp .env.example .env.local
npm install
npm run dev
```

### 3. تشغيل لوحة الإدارة `admin/`
```bash
cd admin
cp .env.example .env.local
npm install
npm run dev
```
