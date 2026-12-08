# GEN-Z STARTUP Admin Dashboard

نظام إدارة مجتمع **GEN-Z STARTUP** (Next.js + Tailwind CSS) لمتابعة الأعضاء المسجلين والبحث والفلترة وتحديث الحالات.

## الإعداد والتشغيل

1. تأكد من تشغيل الـ `backend/` أولاً (`http://localhost:4000`).
2. انسخ `.env.example` إلى `.env.local` وتأكد من ضبط `BACKEND_API_URL`.
3. شغّل لوحة الإدارة على المنفذ `3001`:

```bash
npm install
npm run dev
```

افتح [http://localhost:3001](http://localhost:3001) وسجّل الدخول بحساب الإدارة الذي أنشأته من `backend/`.
