import { GoogleButton } from "@/components/google-button";
import { MemberAvatar } from "@/components/member-avatar";
import { SitePage } from "@/components/site-page";
import { cn } from "@/lib/utils";

export default function Home() {
  return (
    <SitePage>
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
              A shared notebook for what you and your friends owe each other,
              one friend at a time or the whole group. Write down who owes
              you, they approve it, and everyone can see where things stand.
            </p>
            <div className="flex flex-col gap-3">
              <GoogleButton className="sm:items-start" />
              <p className="text-sm text-muted-foreground">
                Free. Each group picks its own currency.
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
            title="Start with a friend, or a group"
            body="Write down what one friend owes you and send them the link, or make a group and drop its invite link in your group chat. Friends join with their Google account."
          />
          <Step
            number={2}
            title="Add what you're owed"
            body="Pick the friend and the amount, or split a bill between everyone who was there. Add a note so nobody has to remember what it was for."
          />
          <Step
            number={3}
            title="They approve it"
            body="It only counts once they say yes. When you're the one who owes, add it yourself and it counts right away. Pay back bit by bit, or settle up everything at once. It's crossed out once it's paid off."
          />
        </ol>
      </section>
    </SitePage>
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
  // For a partly paid back qaryz: the original amount, and the payment.
  of?: string;
  payment?: string;
};

const exampleRows: ExampleRow[] = [
  {
    name: "Aibek Serikov",
    title: "Aibek owes you",
    note: "Taxi from the airport",
    status: "Approved last week",
    amount: "3 000",
    tone: "owed",
    of: "4 500",
    payment: "1 500 paid back, yesterday",
  },
  {
    name: "Dana Mukanova",
    title: "You owe Dana",
    note: "Pizza on Friday",
    status: "Added by you, 2 days ago",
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
    status: "Paid off 3 Oct",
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
                  <div className="flex min-w-0 flex-col gap-0.5">
                    <p className="truncate text-sm font-medium">{row.title}</p>
                    <p className="text-sm text-foreground/80">{row.note}</p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end">
                    <span
                      className={cn(
                        "font-display text-sm font-medium",
                        row.tone === "owed" ? "text-owed" : "text-owe",
                        row.closed && "line-through decoration-[1.5px]",
                      )}
                    >
                      {row.amount}
                    </span>
                    {row.of ? (
                      <span className="text-xs text-muted-foreground">
                        left of {row.of}
                      </span>
                    ) : null}
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">{row.status}</p>
                {row.payment ? (
                  <p className="mt-1 border-l-2 pl-3 text-xs text-muted-foreground">
                    {row.payment}
                  </p>
                ) : null}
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
