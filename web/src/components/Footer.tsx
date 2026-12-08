import Image from "next/image";
import logoImg from "@/assets/logo.png";

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] py-8">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-4 px-4 text-center text-xs text-slate-400 sm:flex-row sm:px-6 sm:text-sm">
        <a href="#" aria-label="Gen Z Startup">
          <Image
            src={logoImg}
            alt="Gen Z Startup"
            sizes="80px"
            className="h-8 w-auto object-contain opacity-95 transition-opacity hover:opacity-100"
          />
        </a>

        <p>© 2026 مجتمع Gen Z Startup لرواد الأعمال الشباب</p>

        <nav
          aria-label="روابط التذييل"
          className="flex flex-wrap items-center justify-center gap-4 text-xs sm:text-sm"
        >
          <a
            href="#why"
            className="text-slate-300 transition-colors hover:text-[#FDC903]"
          >
            المميزات
          </a>
          <a
            href="#community"
            className="text-slate-300 transition-colors hover:text-[#FDC903]"
          >
            المجتمع
          </a>
          <a
            href="#social"
            className="text-slate-300 transition-colors hover:text-[#FDC903]"
          >
            السوشيال ميديا
          </a>
          <a
            href="#register"
            className="font-semibold text-[#FDC903] transition-colors hover:text-[#FFD93D]"
          >
            انضم الآن
          </a>
        </nav>
      </div>
    </footer>
  );
}
