import { waitUntil } from "@vercel/functions";
import { Router } from "express";
import { resolveGovernorateInvite } from "../db/governorates.js";
import { getPool } from "../db/pool.js";
import { getCommunitySettings } from "../db/settings.js";
import { sendNewMemberNotificationEmail } from "../lib/mailer.js";
import { registerSchema } from "../lib/validation.js";
import { createRateLimiter } from "../middleware/rate-limit.js";

export const publicRouter = Router();

const statsRateLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  maxRequests: 60,
  message: "طلبات كثيرة متتالية. حاول بعد قليل.",
});

const registerRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  message: "وصلت للحد الأقصى لمحاولات التسجيل. انتظر قليلاً وحاول مرة أخرى.",
});

publicRouter.get("/stats", statsRateLimiter, async (_req, res, next) => {
  try {
    const [result, settings] = await Promise.all([
      getPool().query<{
        total_members: string;
        approved_members: string;
        idea_count: string;
        mvp_count: string;
        live_count: string;
      }>(`
        SELECT
          COUNT(*) FILTER (WHERE status != 'rejected')::text AS total_members,
          COUNT(*) FILTER (WHERE status = 'approved')::text AS approved_members,
          COUNT(*) FILTER (WHERE stage = 'idea' AND status != 'rejected')::text AS idea_count,
          COUNT(*) FILTER (WHERE stage = 'mvp' AND status != 'rejected')::text AS mvp_count,
          COUNT(*) FILTER (WHERE stage = 'live' AND status != 'rejected')::text AS live_count
        FROM members
      `),
      getCommunitySettings(),
    ]);

    const row = result.rows[0];
    const idea = Number(row?.idea_count ?? 0);
    const mvp = Number(row?.mvp_count ?? 0);
    const live = Number(row?.live_count ?? 0);

    res.json({
      ok: true,
      stats: {
        totalMembers: Number(row?.total_members ?? 0),
        approvedMembers: Number(row?.approved_members ?? 0),
        activeProjects: mvp + live,
        byStage: { idea, mvp, live },
        registrationOpen: settings.registrationOpen,
      },
    });
  } catch (error) {
    next(error);
  }
});

publicRouter.post("/register", registerRateLimiter, async (req, res, next) => {
  try {
    const settings = await getCommunitySettings();
    if (!settings.registrationOpen) {
      res.status(403).json({
        ok: false,
        message:
          "التسجيل متوقف مؤقتاً حالياً. تابعنا على السوشيال ميديا لمعرفة موعد فتح الدفعة القادمة.",
      });
      return;
    }

    const parsed = registerSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      const fieldErrors: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0] ?? "fullName");
        if (!fieldErrors[key]) {
          fieldErrors[key] = issue.message;
        }
      }

      res.status(400).json({
        ok: false,
        message: "راجع البيانات المطلوبة وحاول مرة تانية.",
        errors: fieldErrors,
      });
      return;
    }

    const { fullName, email, whatsapp, governorate, stage, projectBrief } =
      parsed.data;
    const pool = getPool();

    const existing = await pool.query<{ id: string }>(
      "SELECT id FROM members WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email],
    );

    if (existing.rowCount && existing.rowCount > 0) {
      res.status(409).json({
        ok: false,
        message: "البريد الإلكتروني ده مسجل معانا بالفعل.",
        errors: {
          email: "البريد الإلكتروني ده مسجل معانا بالفعل.",
        },
      });
      return;
    }

    const [inserted, govInvite] = await Promise.all([
      pool.query<{
        id: string;
        full_name: string;
        governorate: string;
        stage: "idea" | "mvp" | "live";
        status: string;
        created_at: string;
      }>(
        `INSERT INTO members (full_name, email, whatsapp, governorate, stage, project_brief)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, full_name, governorate, stage, status, created_at`,
        [fullName, email, whatsapp, governorate, stage, projectBrief],
      ),
      resolveGovernorateInvite(governorate),
    ]);

    const member = inserted.rows[0];
    const finalInviteUrl = govInvite.inviteUrl ?? settings.effectiveInviteUrl;

    res.status(201).json({
      ok: true,
      memberId: member.id,
      memberName: member.full_name,
      governorate: member.governorate,
      governorateName: govInvite.governorateName,
      platform: settings.communityPlatform,
      inviteUrl: finalInviteUrl,
      inviteConfigured: Boolean(finalInviteUrl),
      inviteMatchedGovernorate: govInvite.matchedGovernorate,
    });

    if (
      settings.emailNotificationsEnabled &&
      settings.effectiveNotificationEmail
    ) {
      waitUntil(
        sendNewMemberNotificationEmail({
          to: settings.effectiveNotificationEmail,
          memberId: member.id,
          fullName: member.full_name,
          email,
          whatsapp,
          governorateName: govInvite.governorateName,
          stage: member.stage,
          projectBrief,
          createdAt: member.created_at,
        }).catch((mailError: unknown) => {
          console.error(
            "Failed to send new member notification email:",
            mailError instanceof Error ? mailError.message : mailError,
          );
        }),
      );
    }
  } catch (error) {
    next(error);
  }
});
