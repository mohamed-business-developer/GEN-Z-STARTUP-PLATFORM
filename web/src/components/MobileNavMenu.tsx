"use client";

import { useEffect, useRef, useState } from "react";
import { Menu, X } from "lucide-react";

interface NavLinkItem {
  href: string;
  label: string;
}

export function MobileNavMenu({ links }: { links: readonly NavLinkItem[] }) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }

    function handleClickOutside(event: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [open]);

  return (
    <div ref={containerRef} className="md:hidden">
      <button
        type="button"
        suppressHydrationWarning
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={open ? "إغلاق القائمة" : "فتح القائمة"}
        className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-[#04143D] text-slate-100 transition-colors hover:border-[#FDC903]/45 hover:text-[#FDC903] sm:h-10 sm:w-10"
      >
        {open ? (
          <X className="h-5 w-5" aria-hidden="true" />
        ) : (
          <Menu className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      {open && (
        <nav
          aria-label="القائمة الرئيسية للموبايل"
          className="animate-nav-enter absolute inset-x-0 top-full border-b border-white/12 bg-[#000B27] px-4 py-3 shadow-[0_20px_50px_rgba(0,0,0,0.75)]"
        >
          <ul className="flex flex-col gap-1">
            {links.map((link) => (
              <li key={link.href}>
                <a
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="block rounded-xl px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-[#04143D] hover:text-[#FDC903]"
                >
                  {link.label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      )}
    </div>
  );
}
