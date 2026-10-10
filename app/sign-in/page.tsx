import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInCard } from "@/components/auth/sign-in-card";
import { Wordmark } from "@/components/wordmark";
import { safeNext } from "@/lib/safe-redirect";

export const metadata: Metadata = {
  title: "Sign in",
};

export default function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center px-4">
        <Wordmark />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-20">
        <Suspense fallback={<SignInCard next="/app" />}>
          {searchParams.then((params) => (
            <SignInCard next={safeNext(params.next)} />
          ))}
        </Suspense>
      </main>
    </div>
  );
}
