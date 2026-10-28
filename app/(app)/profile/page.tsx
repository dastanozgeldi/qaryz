import type { Metadata } from "next";
import { io } from "next/cache";
import { Suspense } from "react";
import { Profile, ProfileSkeleton } from "@/components/profile";

export const metadata: Metadata = { title: "Profile" };

export default function ProfilePage() {
  return (
    <Suspense fallback={<ProfileSkeleton />}>
      <CurrentProfile />
    </Suspense>
  );
}

async function CurrentProfile() {
  // Keep the UTC year aligned with stats accounting, including after New Year.
  await io();
  return <Profile year={new Date().getUTCFullYear()} />;
}
