import { AppHeader } from "@/components/app-header";
import { AuthRedirect } from "@/components/auth-redirect";
import { NameGate } from "@/components/your-name";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <AuthRedirect />
      <AppHeader />
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-6 pb-16">
        <NameGate>{children}</NameGate>
      </main>
    </>
  );
}
