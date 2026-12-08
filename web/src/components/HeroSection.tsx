import { ArrowDownLeft, CheckCircle2, Sparkles } from "lucide-react";

const HERO_HIGHLIGHTS = [
  "تسجيل في أقل من دقيقة",
  "تحويل مباشر لجروب المجتمع",
  "بدون أي تعقيد أو خطوات زيادة",
];

export function HeroSection() {
  return (
    <section className="relative overflow-hidden pt-10 pb-12 sm:pt-20 sm:pb-20">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow badge */}
          <div className="animate-hero-rise mb-6 inline-flex items-center gap-2 rounded-full border border-[#FDC903]/30 bg-[#04143D]/85 px-3.5 py-1.5 text-xs font-medium text-[#FFD93D] shadow-[0_0_24px_rgba(253,201,3,0.12)] sm:px-4 sm:text-sm">
            <span className="relative flex h-2 w-2" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FDC903] opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-[#FDC903]" />
            </span>
            <Sparkles
              className="h-3.5 w-3.5 text-[#FDC903]"
              aria-hidden="true"
            />
            <span>مجتمع رواد الأعمال الشباب • الجيل الجديد</span>
          </div>

          {/* Fluid typography scales cleanly from 320px phones to wide desktops */}
          <h1 className="animate-hero-rise text-[clamp(1.9rem,6.5vw,3.75rem)] font-bold leading-[1.2] tracking-tight text-white">
            مكانك الحقيقي لو بتبني{" "}
            <span className="relative inline-block whitespace-nowrap">
              <span className="bg-gradient-to-l from-[#FDC903] via-[#FFE566] to-white bg-clip-text text-transparent">
                مشروعك الجاي
              </span>
              <svg
                aria-hidden="true"
                viewBox="0 0 260 18"
                fill="none"
                className="pointer-events-none absolute -bottom-2 right-0 h-3 w-full text-[#FDC903] sm:-bottom-2.5 sm:h-3.5"
                preserveAspectRatio="none"
              >
                <path
                  d="M6 12C68 3 168 2 254 11"
                  stroke="currentColor"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                />
              </svg>
            </span>
          </h1>

          <p
            className="animate-hero-rise mx-auto mt-7 max-w-2xl text-sm leading-7 text-slate-300 sm:mt-8 sm:text-lg sm:leading-8"
            style={{ animationDelay: "70ms" }}
          >
            مجتمع{" "}
            <span
              dir="ltr"
              className="inline-block whitespace-nowrap font-latin font-bold text-[#FDC903]"
            >
              Gen Z Startup
            </span>{" "}
            بيجمع المؤسسين وصنّاع المشاريع من جيل Z في مساحة واحدة — تشبيك سريع،
            تبادل خبرات، وانطلاقة عملية من غير حشو ولا تعقيد.
          </p>

          <div
            className="animate-hero-rise mt-8 flex flex-col items-center justify-center gap-3 sm:mt-9 sm:flex-row sm:gap-3.5"
            style={{ animationDelay: "110ms" }}
          >
            <a
              href="#register"
              className="group relative inline-flex w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#FDC903] px-7 py-3.5 text-sm font-bold text-[#000B27] shadow-[0_0_32px_rgba(253,201,3,0.34)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.02] hover:bg-[#FFD93D] hover:shadow-[0_0_44px_rgba(253,201,3,0.5)] active:scale-[0.98] sm:w-auto sm:px-8 sm:py-4 sm:text-base"
            >
              <span>انضم للمجتمع دلوقتي</span>
              <ArrowDownLeft
                className="h-4 w-4 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:translate-y-0.5"
                aria-hidden="true"
              />
            </a>

            <a
              href="#why"
              className="inline-flex w-full items-center justify-center rounded-xl border border-white/15 bg-[#04143D]/75 px-6 py-3.5 text-sm font-medium text-slate-200 transition-all duration-200 hover:scale-[1.01] hover:border-[#FDC903]/45 hover:bg-[#071C4F] hover:text-white active:scale-[0.98] sm:w-auto sm:py-4"
            >
              إيه اللي يميز المجتمع؟
            </a>
          </div>

          <ul
            className="animate-hero-rise mx-auto mt-8 grid w-full max-w-xl grid-cols-1 gap-2 rounded-2xl border border-white/10 bg-[#04143D]/55 px-4 py-3 text-xs text-slate-300 sm:mt-10 sm:inline-flex sm:w-auto sm:max-w-none sm:flex-wrap sm:items-center sm:justify-center sm:gap-x-6 sm:px-5 sm:text-sm"
            style={{ animationDelay: "140ms" }}
          >
            {HERO_HIGHLIGHTS.map((item) => (
              <li
                key={item}
                className="inline-flex items-center justify-center gap-1.5"
              >
                <CheckCircle2
                  className="h-4 w-4 shrink-0 text-[#FDC903]"
                  aria-hidden="true"
                />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
