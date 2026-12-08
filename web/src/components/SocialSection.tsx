import type { ReactNode } from "react";
import { ArrowUpLeft } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SOCIAL_CHANNELS, type SocialPlatformId } from "@/config/social";

function AppPlatformIcon({ id }: { id: SocialPlatformId }): ReactNode {
  switch (id) {
    case "instagram":
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-[#F58529] via-[#DD2A7B] to-[#8134AF] text-white shadow-[0_8px_20px_rgba(221,42,123,0.35)]">
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <rect x="3" y="3" width="18" height="18" rx="5" stroke="currentColor" strokeWidth="2" />
            <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="2" />
            <circle cx="17.5" cy="6.5" r="1.2" fill="currentColor" />
          </svg>
        </div>
      );
    case "linkedin":
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0A66C2] text-white shadow-[0_8px_20px_rgba(10,102,194,0.38)]">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
            <path d="M6.94 8.5H3.56V19.5H6.94V8.5ZM5.25 3.5C4.14 3.5 3.25 4.39 3.25 5.5C3.25 6.6 4.14 7.5 5.25 7.5C6.35 7.5 7.25 6.6 7.25 5.5C7.25 4.39 6.35 3.5 5.25 3.5ZM20.44 13.02C20.44 9.88 18.76 8.22 16.16 8.22C14.37 8.22 13.48 9.2 13.02 9.93V8.5H9.65C9.7 9.48 9.65 19.5 9.65 19.5H13.02V13.36C13.02 13.02 13.05 12.69 13.15 12.45C13.42 11.78 14.03 11.09 15.07 11.09C16.41 11.09 17.06 12.11 17.06 13.6V19.5H20.44V13.02Z" />
          </svg>
        </div>
      );
    case "tiktok":
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/15 bg-[#010101] shadow-[0_8px_20px_rgba(37,244,238,0.2)]">
          <svg viewBox="0 0 24 24" fill="none" className="h-6 w-6" aria-hidden="true">
            <path
              d="M15.8 3C16.1 5.1 17.5 6.7 19.6 7.1V10.1C18.1 10 16.8 9.5 15.7 8.7V14.7C15.7 18.1 13 20.6 9.6 20.6C6.4 20.6 3.9 18.1 3.9 14.9C3.9 11.7 6.5 9.1 9.8 9.2V12.4C8.3 12.3 7 13.4 7 14.9C7 16.3 8.1 17.4 9.6 17.4C11.3 17.4 12.5 16.2 12.5 14.2V3H15.8Z"
              fill="#25F4EE"
              transform="translate(-0.7 -0.5)"
            />
            <path
              d="M15.8 3C16.1 5.1 17.5 6.7 19.6 7.1V10.1C18.1 10 16.8 9.5 15.7 8.7V14.7C15.7 18.1 13 20.6 9.6 20.6C6.4 20.6 3.9 18.1 3.9 14.9C3.9 11.7 6.5 9.1 9.8 9.2V12.4C8.3 12.3 7 13.4 7 14.9C7 16.3 8.1 17.4 9.6 17.4C11.3 17.4 12.5 16.2 12.5 14.2V3H15.8Z"
              fill="#FE2C55"
              transform="translate(0.7 0.5)"
            />
            <path
              d="M15.8 3C16.1 5.1 17.5 6.7 19.6 7.1V10.1C18.1 10 16.8 9.5 15.7 8.7V14.7C15.7 18.1 13 20.6 9.6 20.6C6.4 20.6 3.9 18.1 3.9 14.9C3.9 11.7 6.5 9.1 9.8 9.2V12.4C8.3 12.3 7 13.4 7 14.9C7 16.3 8.1 17.4 9.6 17.4C11.3 17.4 12.5 16.2 12.5 14.2V3H15.8Z"
              fill="#FFFFFF"
            />
          </svg>
        </div>
      );
    case "facebook":
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#1877F2] text-white shadow-[0_8px_20px_rgba(24,119,242,0.38)]">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-6 w-6" aria-hidden="true">
            <path d="M13.8 20.5V12.8H16.4L16.8 9.8H13.8V7.9C13.8 7 14.1 6.4 15.3 6.4H17V3.7C16.7 3.7 15.7 3.6 14.6 3.6C12.2 3.6 10.6 5.1 10.6 7.7V9.8H8V12.8H10.6V20.5H13.8Z" />
          </svg>
        </div>
      );
    case "x":
      return (
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 bg-[#090D16] text-white shadow-[0_8px_20px_rgba(0,0,0,0.45)]">
          <svg viewBox="0 0 24 24" fill="currentColor" className="h-5 w-5" aria-hidden="true">
            <path d="M18.244 2.25H21.552L14.325 10.51L22.827 21.75H16.17L10.956 14.933L4.99 21.75H1.68L9.41 12.915L1.254 2.25H8.08L12.793 8.481L18.244 2.25ZM17.083 19.77H18.916L7.084 4.126H5.117L17.083 19.77Z" />
          </svg>
        </div>
      );
  }
}

export function SocialSection() {
  return (
    <section id="social" className="section-defer py-10 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="mb-8 text-center sm:mb-10">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              تابع{" "}
              <span
                dir="ltr"
                className="mx-1 inline-block whitespace-nowrap font-latin text-[#FDC903]"
              >
                Gen Z Startup
              </span>{" "}
              على السوشيال ميديا
            </h2>
            <p className="mt-2 text-sm text-slate-300 sm:text-base">
              خليك قريب من قصص المؤسسين، اللقاءات، وآخر أخبار المجتمع على منصاتنا.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-5">
            {SOCIAL_CHANNELS.map((channel, index) => {
              const isLastOnMobile = index === SOCIAL_CHANNELS.length - 1;
              const spanClass = isLastOnMobile
                ? "col-span-2 md:col-span-1"
                : "";

              const cardInner = (
                <div className="flex h-full flex-col gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="transition-transform duration-200 group-hover:scale-105">
                      <AppPlatformIcon id={channel.id} />
                    </div>
                    {channel.href ? (
                      <ArrowUpLeft
                        className="h-4 w-4 text-slate-400 transition-transform duration-200 group-hover:-translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-[#FDC903]"
                        aria-hidden="true"
                      />
                    ) : (
                      <span className="rounded-full border border-white/10 bg-white/[0.05] px-2.5 py-0.5 text-[11px] text-slate-300">
                        قريباً
                      </span>
                    )}
                  </div>

                  <div>
                    <h3
                      dir="ltr"
                      className="font-latin text-right text-base font-bold text-white"
                    >
                      {channel.name}
                    </h3>
                    <p className="mt-1 text-xs leading-6 text-slate-300">
                      {channel.tagline}
                    </p>
                  </div>
                </div>
              );

              if (channel.href) {
                return (
                  <a
                    key={channel.id}
                    href={channel.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group block rounded-2xl border border-white/10 bg-[#04143D]/75 p-4 transition-all duration-200 hover:-translate-y-1 hover:border-[#FDC903]/45 hover:bg-[#061A4D] sm:p-5 ${spanClass}`}
                  >
                    {cardInner}
                  </a>
                );
              }

              return (
                <div
                  key={channel.id}
                  className={`group rounded-2xl border border-white/10 bg-[#04143D]/60 p-4 transition-all duration-200 hover:border-white/20 sm:p-5 ${spanClass}`}
                >
                  {cardInner}
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
