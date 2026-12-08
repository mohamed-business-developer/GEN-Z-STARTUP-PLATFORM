import Image from "next/image";
import { ArrowUpLeft } from "lucide-react";
import logoImg from "@/assets/logo.png";
import { MobileNavMenu } from "@/components/MobileNavMenu";

const NAV_LINKS = [
  { href: "#why", label: "المميزات" },
  { href: "#community", label: "أرقام المجتمع" },
  { href: "#register", label: "التسجيل" },
  { href: "#social", label: "السوشيال ميديا" },
] as const;

export function Navbar() {
  return (
    <header className="animate-nav-enter sticky top-0 z-40 border-b border-white/[0.08] bg-[#000B27]/90 backdrop-blur-md">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#FDC903]/45 to-transparent"
      />

      <div className="relative mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-3.5 sm:h-18 sm:gap-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-2.5">
          <a
            href="#"
            aria-label="Gen Z Startup الرئيسية"
            className="inline-flex shrink-0 items-center transition-transform duration-200 hover:scale-[1.03]"
          >
            <Image
              src={logoImg}
              alt="Gen Z Startup"
              preload
              fetchPriority="high"
              sizes="(max-width: 640px) 84px, 118px"
              className="h-8 w-auto object-contain sm:h-11"
            />
          </a>

          <span className="hidden items-center gap-1.5 rounded-full border border-[#FDC903]/25 bg-[#FDC903]/10 px-2.5 py-1 text-[11px] font-medium text-[#FFD93D] lg:inline-flex">
            <span
              aria-hidden="true"
              className="h-1.5 w-1.5 rounded-full bg-[#FDC903]"
            />
            <span>التسجيل مفتوح</span>
          </span>
        </div>

        <nav
          aria-label="التنقل الرئيسي"
          className="hidden items-center gap-1 rounded-full border border-white/10 bg-[#04143D]/70 p-1 md:flex"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-white/[0.08] hover:text-[#FDC903] lg:px-3.5 lg:text-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <a
            href="#register"
            className="inline-flex items-center gap-1 rounded-full bg-[#FDC903] px-3 py-1.5 text-xs font-bold text-[#000B27] shadow-[0_0_20px_rgba(253,201,3,0.28)] transition-all duration-200 hover:-translate-y-0.5 hover:scale-[1.03] hover:bg-[#FFD93D] active:scale-[0.97] sm:gap-1.5 sm:px-5 sm:py-2 sm:text-sm"
          >
            <span>سجّل دلوقتي</span>
            <ArrowUpLeft className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
          </a>

          <MobileNavMenu links={NAV_LINKS} />
        </div>
      </div>
    </header>
  );
}
