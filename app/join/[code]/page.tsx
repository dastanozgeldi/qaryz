import { fetchQuery } from "convex/nextjs";
import type { Metadata } from "next";
import { cacheLife } from "next/cache";
import { Suspense } from "react";
import { JoinCard, JoinSkeleton } from "@/components/join-card";
import { Wordmark } from "@/components/wordmark";
import { api } from "@/convex/_generated/api";

async function getInvitePreview(inviteCode: string) {
  "use cache";
  cacheLife("minutes");
  return fetchQuery(api.groups.preview, { inviteCode });
}

export async function generateMetadata({
  params,
}: PageProps<"/join/[code]">): Promise<Metadata> {
  const { code } = await params;
  const preview = await getInvitePreview(code);
  if (!preview) {
    return { title: "Invite link expired", robots: { index: false } };
  }
  const description = `${preview.memberCount} ${
    preview.memberCount === 1 ? "person keeps" : "people keep"
  } track of who owes whom here. Join to see the balances.`;
  return {
    title: `Join ${preview.name}`,
    description,
    robots: { index: false },
    openGraph: { title: `Join ${preview.name} on qaryz`, description },
  };
}

export default function JoinPage({ params, searchParams }: PageProps<"/join/[code]">) {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex h-14 w-full max-w-5xl items-center px-4">
        <Wordmark />
      </header>
      <main className="flex flex-1 items-center justify-center px-4 pb-20">
        <Suspense fallback={<JoinSkeleton />}>
          {Promise.all([params, searchParams]).then(([{ code }, query]) => (
            <JoinCard code={code} autoJoin={query.go === "1"} />
          ))}
        </Suspense>
      </main>
    </div>
  );
}
