import type { Metadata } from "next";
import { Onboarding } from "@/components/onboarding";

export const metadata: Metadata = {
  title: "Add a group",
};

export default function NewGroupPage() {
  return <Onboarding />;
}
