import Link from "next/link";
import { GoogleButton } from "@/components/google-button";
import { MemberAvatar } from "@/components/member-avatar";
import { Button } from "@/components/ui/button";
import { Wordmark } from "@/components/wordmark";
import { cn } from "@/lib/utils";

export default function Home() {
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

      <main className="flex flex-1 flex-col">
        <div className="grid gap-14 pt-8 pr-4 pb-20 sm:pt-14 sm:pr-8 lg:grid-cols-[1.15fr_1fr] lg:items-center lg:gap-16 lg:pb-28">
          <section className="flex flex-col gap-8">
            <div className="flex flex-col gap-5">
              <h1 className="font-heading text-[clamp(4.25rem,15vw,9.5rem)] leading-[0.85] font-bold tracking-[-0.045em]">
                qaryz
              </h1>
              <p className="text-muted-foreground">
                <span className="italic">noun</span>, from Kazakh{" "}
                <span lang="kk">қарыз</span>, said{" "}
                <span className="font-medium text-foreground">qa-RYZ</span>
              </p>
              <ol className="flex max-w-xl list-decimal flex-col gap-2 pl-5 text-lg text-pretty marker:font-display marker:text-sm marker:text-muted-foreground">
                <li className="pl-1">A debt; money owed to someone.</li>
                <li className="pl-1">
                  The 3 000 your friend still owes you for the taxi from the
                  airport.
                </li>
              </ol>
            </div>

            <div className="flex max-w-md flex-col gap-5">
              <p className="text-pretty text-muted-foreground">
                A shared notebook for your friend group. Write down who owes
                you, they approve it, and everyone can see where things stand.
              </p>
              <div className="flex flex-col gap-3">
                <GoogleButton className="sm:items-start" />
                <p className="text-sm text-muted-foreground">
                  Free. Works with whatever currency your group uses.
                </p>
              </div>
            </div>
          </section>

          <ExampleGroup />
        </div>

        <section
          aria-labelledby="how-it-works"
          className="border-t pt-12 pr-4 pb-20 sm:pr-8"
        >
          <h2 id="how-it-works" className="font-heading text-xl font-semibold tracking-tight">
            How it works
          </h2>
          <ol className="mt-8 grid gap-10 sm:grid-cols-3 sm:gap-8">
            <Step
              number={1}
              title="Make a group"
              body="Give it a name and send the invite link to your group chat. Friends join with their Google account."
            />
            <Step
              number={2}
              title="Add what you're owed"
              body="Pick the friend, type the amount, and add a note so nobody has to remember what it was for."
            />
            <Step
              number={3}
              title="They approve it"
              body="It only counts once they say yes. When they pay you back, mark it paid back and it's crossed out."
            />
          </ol>
        </section>
      </main>

      <footer className="flex flex-wrap items-center justify-between gap-2 border-t py-6 pr-4 text-sm text-muted-foreground sm:pr-8">
        <span>qaryz is Kazakh for debt.</span>
        <Link href="/sign-in" className="underline-offset-4 hover:text-foreground hover:underline">
          Sign in
        </Link>
      </footer>
    </div>
  );
}

function Step({
  number,
  title,
  body,
}: {
  number: number;
  title: string;
  body: string;
}) {
  return (
    <li className="flex flex-col gap-2">
      <span className="font-display text-3xl font-semibold text-primary">
        {number}
      </span>
      <h3 className="font-medium">{title}</h3>
      <p className="text-sm text-pretty text-muted-foreground">{body}</p>
    </li>
  );
}

type ExampleRow = {
  name: string;
  title: string;
  note: string;
  status: string;
  amount: string;
  tone: "owed" | "owe";
  closed?: boolean;
};

const exampleRows: ExampleRow[] = [
  {
    name: "Aibek Serikov",
    title: "Aibek owes you",
    note: "Taxi from the airport",
    status: "Approved yesterday",
    amount: "3 000",
    tone: "owed",
  },
  {
    name: "Dana Mukanova",
    title: "You owe Dana",
    note: "Pizza on Friday",
    status: "Approved 2 days ago",
    amount: "1 500",
    tone: "owe",
  },
  {
    name: "Timur Akhmetov",
    title: "Timur owes you",
    note: "Concert tickets",
    status: "Waiting for Timur to approve",
    amount: "6 000",
    tone: "owed",
  },
  {
    name: "Miras Bekov",
    title: "Miras owes you",
    note: "Groceries for the trip",
    status: "Paid back 3 Oct",
    amount: "2 000",
    tone: "owed",
    closed: true,
  },
];

function ExampleGroup() {
  return (
    <figure className="flex flex-col gap-3">
      <div className="flex flex-col gap-5 rounded-2xl border bg-card p-5 shadow-sm sm:p-6">
        <div className="flex items-baseline justify-between gap-3">
          <p className="font-heading text-lg font-semibold tracking-tight">Dorm 404</p>
          <p className="text-sm text-muted-foreground">5 people</p>
        </div>
        <div className="flex flex-col gap-1">
          <p className="text-sm text-muted-foreground">Overall, you&apos;re owed</p>
          <p className="font-display text-5xl font-semibold text-owed">1 500</p>
          <p className="text-sm text-muted-foreground">6 000 waiting for approval</p>
        </div>
        <ul className="flex flex-col divide-y border-t">
          {exampleRows.map((row) => (
            <li key={row.name} className={cn("flex gap-3 py-3", row.closed && "opacity-70")}>
              <MemberAvatar name={row.name} className="mt-0.5" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <div className="flex items-baseline justify-between gap-3">
                  <p className="truncate text-sm font-medium">{row.title}</p>
                  <span
                    className={cn(
                      "font-display text-sm font-medium",
                      row.tone === "owed" ? "text-owed" : "text-owe",
                      row.closed && "line-through decoration-[1.5px]",
                    )}
                  >
                    {row.amount}
                  </span>
                </div>
                <p className="text-sm text-foreground/80">{row.note}</p>
                <p className="text-xs text-muted-foreground">{row.status}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <figcaption className="text-sm text-muted-foreground">
        A group&apos;s page. Timur&apos;s 6 000 counts once it&apos;s approved.
      </figcaption>
    </figure>
  );
}
