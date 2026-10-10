import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";

const footerLink =
  "underline-offset-4 hover:text-foreground hover:underline";

/** Header, footer and notebook margin line shared by the public pages. */
export function SitePage({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative mx-auto flex min-h-dvh w-full max-w-6xl flex-col pl-9 sm:pl-16">
      {/* The red margin line of a school notebook. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-5 w-px bg-margin sm:left-9"
      />

      <header className="flex h-16 items-center justify-between pr-4 sm:pr-8">
        <Wordmark />
        <Button variant="ghost" nativeButton={false} render={<Link href="/sign-in" />}>
          Sign in
        </Button>
      </header>

      <main className="flex flex-1 flex-col">{children}</main>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t py-6 pr-4 text-sm text-muted-foreground sm:pr-8">
        <span>qaryz is Kazakh for debt.</span>
        <nav aria-label="Footer" className="flex gap-5">
          <Link href="/privacy" className={footerLink}>
            Privacy
          </Link>
          <Link href="/sign-in" className={footerLink}>
            Sign in
          </Link>
        </nav>
      </footer>
    </div>
  );
}
