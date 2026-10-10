"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Spinner } from "@/components/ui/spinner";
import { signInWithGoogle } from "@/lib/auth-client";
import { cn } from "@/lib/utils";

export function GoogleButton({
  returnTo,
  children = "Continue with Google",
  className,
}: {
  returnTo?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);

  async function onClick() {
    setPending(true);
    setFailed(false);
    const result = await signInWithGoogle(returnTo);
    // On success the browser is already on its way to Google.
    if (result.error) {
      setPending(false);
      setFailed(true);
    }
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Button
        size="lg"
        className="h-11 px-4 text-[0.95rem]"
        onClick={onClick}
        disabled={pending}
      >
        {pending ? <Spinner data-icon="inline-start" /> : <GoogleLogo />}
        {children}
      </Button>
      {failed ? (
        <p role="alert" className="text-sm text-destructive">
          Couldn&apos;t reach Google. Try again in a moment.
        </p>
      ) : null}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg data-icon="inline-start" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#FFC107"
        d="M21.8 10.2H21V10h-9v4h5.65A6 6 0 1 1 16 7.5l2.83-2.83A10 10 0 1 0 22 12c0-.6-.06-1.2-.2-1.8Z"
      />
      <path
        fill="#FF3D00"
        d="m3.15 7.35 3.29 2.41A6 6 0 0 1 16 7.5l2.83-2.83A10 10 0 0 0 3.15 7.35Z"
      />
      <path
        fill="#4CAF50"
        d="M12 22a10 10 0 0 0 6.7-2.6l-3.1-2.62A6 6 0 0 1 6.34 14l-3.27 2.52A10 10 0 0 0 12 22Z"
      />
      <path
        fill="#1976D2"
        d="M21.8 10.2H21V10h-9v4h5.65a6 6 0 0 1-2.05 2.78l3.1 2.62C18.48 19.6 22 17 22 12c0-.6-.06-1.2-.2-1.8Z"
      />
    </svg>
  );
}
