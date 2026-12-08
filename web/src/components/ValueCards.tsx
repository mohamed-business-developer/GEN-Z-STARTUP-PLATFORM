import { Flame, Rocket, Users } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

const VALUE_PILLARS = [
  {
    number: "01",
    title: "تشبيك مع مؤسسين في سنك",
    description:
      "اتعرف على شباب بيفكروا زيك وشغالين على مشاريع حقيقية — سواء لسه في مرحلة الفكرة أو عندك منتج شغال.",
    icon: Users,
  },
  {
    number: "02",
    title: "تجارب عملية بدون تنظير",
    description:
      "اسأل في العقبات اليومية، خد رأي صريح على فكرتك أو الـ MVP بتاعك، واتعلم من تجارب غيرك مباشرة.",
    icon: Flame,
  },
  {
    number: "03",
    title: "انطلاقة أسرع وشراكات حقيقية",
    description:
      "اعرض مشروعك، لاقي شريك تقني أو تسويقي يكمل معاك، وابدأ أول خطوة وسط ناس بتتحرك بسرعة.",
    icon: Rocket,
  },
];

export function ValueCards() {
  return (
    <section id="why" className="section-defer py-10 sm:py-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="mb-8 flex flex-col gap-2 text-center sm:mb-10">
            <h2 className="text-2xl font-bold text-white sm:text-3xl">
              ليه تنضم لـ{" "}
              <span
                dir="ltr"
                className="mx-1 inline-block whitespace-nowrap font-latin text-[#FDC903]"
              >
                Gen Z Startup
              </span>
              ؟
            </h2>
            <p className="text-sm text-slate-300 sm:text-base">
              المهم كله في 3 نقط — مجتمع مركز معمول عشان يساعدك تبدأ وتكبر.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {VALUE_PILLARS.map((pillar, index) => {
              const Icon = pillar.icon;
              const isLast = index === VALUE_PILLARS.length - 1;

              return (
                <article
                  key={pillar.number}
                  className={`group relative overflow-hidden rounded-2xl border border-white/10 bg-[#04143D]/75 p-5 transition-all duration-200 hover:-translate-y-1.5 hover:border-[#FDC903]/45 hover:bg-[#061A4D] sm:p-6 ${
                    isLast ? "sm:col-span-2 lg:col-span-1" : ""
                  }`}
                >
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-l from-transparent via-[#FDC903]/0 to-transparent transition-opacity duration-300 group-hover:via-[#FDC903]/70"
                  />

                  <div className="mb-5 flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#FDC903]/25 bg-[#FDC903]/12 text-[#FDC903] transition-transform duration-300 group-hover:scale-110 group-hover:rotate-3">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <span
                      dir="ltr"
                      className="font-latin text-xs font-bold tracking-widest text-slate-400 transition-colors group-hover:text-[#FDC903]"
                    >
                      {pillar.number}
                    </span>
                  </div>

                  <h3 className="text-lg font-bold text-white">{pillar.title}</h3>
                  <p className="mt-2.5 text-sm leading-7 text-slate-300">
                    {pillar.description}
                  </p>
                </article>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
