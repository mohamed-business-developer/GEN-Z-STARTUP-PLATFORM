import cors from "cors";
import express, { type NextFunction, type Request, type Response } from "express";
import * as helmetNamespace from "helmet";
import { ConfigurationError, getAllowedOrigins } from "./config/env.js";
import { getPool } from "./db/pool.js";
import { adminRouter } from "./routes/admin.js";
import { authRouter } from "./routes/auth.js";
import { publicRouter } from "./routes/public.js";

function createHelmetMiddleware(): express.RequestHandler {
  const ns = helmetNamespace as unknown as { default?: unknown };
  const factory =
    typeof ns.default === "function"
      ? ns.default
      : ns.default &&
          typeof (ns.default as { default?: unknown }).default === "function"
        ? (ns.default as { default: unknown }).default
        : helmetNamespace;

  return (factory as () => express.RequestHandler)();
}

export function createApp() {
  const app = express();
  const allowedOrigins = getAllowedOrigins();

  app.disable("x-powered-by");
  app.set("trust proxy", 1);
  app.use(createHelmetMiddleware());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin)) {
          callback(null, true);
          return;
        }
        callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
      methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      allowedHeaders: ["Content-Type", "Authorization"],
      maxAge: 86_400,
    }),
  );
  app.use(express.json({ limit: "64kb" }));

  app.get("/", (_req, res) => {
    res.json({
      ok: true,
      service: "gen-z-startup-backend",
      health: "/health",
    });
  });

  app.get("/health", async (req, res) => {
    const checkDb = req.query.db === "1";
    if (!checkDb) {
      res.json({ ok: true, service: "gen-z-startup-backend" });
      return;
    }

    try {
      await getPool().query("SELECT 1");
      res.json({ ok: true, service: "gen-z-startup-backend", db: "connected" });
    } catch (error) {
      console.error("Database health check failed:", error);
      res.status(503).json({
        ok: false,
        service: "gen-z-startup-backend",
        db: "unavailable",
      });
    }
  });

  app.use("/api/public", publicRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/admin", adminRouter);

  app.use((_req, res) => {
    res.status(404).json({ ok: false, message: "المسار غير موجود." });
  });

  app.use(
    (err: Error, _req: Request, res: Response, _next: NextFunction): void => {
      if (err instanceof ConfigurationError) {
        res.status(503).json({
          ok: false,
          message:
            "قاعدة البيانات غير مضبوطة بعد: أضف DATABASE_URL في ملف backend/.env ثم أعد التشغيل.",
        });
        return;
      }

      const httpError = err as Error & { status?: number; type?: string };
      if (err instanceof SyntaxError && httpError.status === 400) {
        res.status(400).json({ ok: false, message: "صيغة الطلب غير صالحة." });
        return;
      }
      if (httpError.type === "entity.too.large" || httpError.status === 413) {
        res.status(413).json({ ok: false, message: "حجم البيانات المرسلة كبير جداً." });
        return;
      }

      console.error("Unhandled backend error:", err.message);
      if (err.message === "Origin not allowed by CORS") {
        res.status(403).json({ ok: false, message: "غير مسموح بهذا النطاق." });
        return;
      }
      res.status(500).json({
        ok: false,
        message: "حدث خطأ غير متوقع في السيرفر.",
      });
    },
  );

  return app;
}

const app = createApp();
export default app;
