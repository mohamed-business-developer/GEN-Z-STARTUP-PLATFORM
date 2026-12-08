import { Suspense } from "react";
import {
  CommunityStats,
  CommunityStatsFallback,
} from "@/components/CommunityStats";
import { Footer } from "@/components/Footer";
import { HeroSection } from "@/components/HeroSection";
import { Navbar } from "@/components/Navbar";
import { RegistrationForm } from "@/components/RegistrationForm";
import { SocialSection } from "@/components/SocialSection";
import { ValueCards } from "@/components/ValueCards";

export default function Home() {
  return (
    <div className="relative flex min-h-screen flex-col">
      {/* Lightweight pre-composited radial gradients + subtle gold grid */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div className="bg-grid-pattern absolute inset-0 opacity-65 [mask-image:radial-gradient(ellipse_at_top,black_30%,transparent_75%)]" />
        <div className="animate-ambient-drift bg-brand-ambient absolute -inset-6" />
      </div>

      <Navbar />

      <main className="flex-1">
        <HeroSection />
        <ValueCards />
        <Suspense fallback={<CommunityStatsFallback />}>
          <CommunityStats />
        </Suspense>
        <RegistrationForm />
        <SocialSection />
      </main>

      <Footer />
    </div>
  );
}
