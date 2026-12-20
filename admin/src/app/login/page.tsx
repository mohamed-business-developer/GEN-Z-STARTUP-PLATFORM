import { Suspense } from "react";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/LoginForm";
import { LoginPageSkeleton } from "@/components/Skeletons";
import { getAuthenticatedAdmin } from "@/lib/auth";

async function LoginGate() {
  const admin = await getAuthenticatedAdmin();
  if (admin) {
    redirect("/");
  }

  return <LoginForm />;
}

export default function LoginPage() {
  return (
    <main className="relative flex min-h-screen items-center justify-center px-4 py-12">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={{
            backgroundImage:
              "radial-gradient(60% 45% at 50% 0%, rgba(253, 201, 3, 0.14), transparent 72%)",
          }}
        />
      </div>

      <Suspense fallback={<LoginPageSkeleton />}>
        <LoginGate />
      </Suspense>
    </main>
  );
}
