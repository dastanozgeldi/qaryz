import type { Metadata } from "next";
import { SitePage } from "@/components/site-page";

export const metadata: Metadata = {
  title: "Privacy",
  description:
    "What qaryz stores, who can see it, and how to get a copy or have it deleted.",
};

const CONTACT = "privacy@qaryz.com";
const LAST_UPDATED = "25 October 2026";

const services = [
  {
    name: "Convex",
    role: "Database and backend, including sign-in",
    where: "United States (AWS us-east-1)",
  },
  {
    name: "Vercel",
    role: "Hosts the website",
    where: "United States",
  },
  {
    name: "Google",
    role: "Sign-in. Profile photos load from Google’s servers.",
    where: "Google’s data centers",
  },
  {
    name: "Cloudflare",
    role: `Domain name, and forwarding email sent to ${CONTACT}. It doesn’t see your use of the app.`,
    where: "Cloudflare’s network",
  },
  {
    name: "Telegram",
    role: "Only if you tap Share to Telegram, which opens Telegram’s share page with the link and the message that goes with it. For a one-on-one, that message includes the amount and note.",
    where: "Telegram’s servers",
  },
];

export default function PrivacyPage() {
  return (
    <SitePage>
      <article className="flex max-w-[68ch] flex-col gap-12 pt-8 pr-4 pb-20 sm:pt-14 sm:pr-8">
        <header className="flex flex-col gap-3">
          <h1 className="font-heading text-4xl font-bold tracking-tight sm:text-5xl">
            Privacy
          </h1>
          <p className="text-muted-foreground">Last updated {LAST_UPDATED}</p>
        </header>

        <p className="text-lg text-pretty">
          qaryz is a small app for keeping track of money owed within friend
          groups. It’s run by Dastan Ozgeldi (“we” below). This page explains
          what qaryz stores, who can see it, and how to get it deleted.
        </p>

        <section
          aria-labelledby="short-version"
          className="flex flex-col gap-3 rounded-2xl border bg-card p-5 shadow-xs sm:p-6"
        >
          <h2 id="short-version" className="font-heading text-lg font-semibold">
            The short version
          </h2>
          <ul className="flex list-disc flex-col gap-2 pl-5 marker:text-muted-foreground">
            <li>We keep only what the app needs to work.</li>
            <li>
              The people you keep qaryz with, in a group or one-on-one, see
              your name, photo and the qaryz you share with them. Nobody else
              does.
            </li>
            <li>No ads, no analytics, no tracking. Your data is never sold.</li>
            <li>
              Email{" "}
              <a className="underline underline-offset-4" href={`mailto:${CONTACT}`}>
                {CONTACT}
              </a>{" "}
              to get a copy of your data or have it deleted.
            </li>
          </ul>
        </section>

        <Section id="what-we-store" title="What qaryz stores">
          <ul className="flex list-disc flex-col gap-3 pl-5 marker:text-muted-foreground">
            <li>
              <strong className="font-medium">From your Google account:</strong>{" "}
              your name, email address, profile photo and Google account ID.
              The name is only a starting point: qaryz asks you to confirm or
              change it before you use the app, and the one you pick replaces
              it.
              qaryz only asks Google for these, so it can’t see anything else in
              your Google account, such as your contacts, mail or files. Google
              also hands over sign-in tokens, which qaryz stores encrypted and
              doesn’t use.
            </li>
            <li>
              <strong className="font-medium">What you do in qaryz:</strong> the
              groups you create or join, the one-on-ones you start or open
              (with the name you typed for the other person, until they open
              your link), each qaryz you add or are added to
              (amount, currency, note, whether it was approved or declined), bills you
              split and who was in them, each payment made towards paying it
              back, each time you settle up with someone, and when each of
              those happened. We also keep your yearly totals of accepted qaryz
              lent and owed, separately for each currency. These totals are
              private to your account.
            </li>
            <li>
              <strong className="font-medium">Sign-in sessions:</strong> the IP
              address and browser each session started from, to keep your
              account secure. A session ends after 30 days without use, or when
              you sign out.
            </li>
            <li>
              <strong className="font-medium">On your device:</strong> a cookie
              that keeps you signed in, plus your theme, saved in your browser.
              There are no analytics, advertising or tracking cookies.
            </li>
          </ul>
        </Section>

        <Section id="who-can-see-it" title="Who can see it">
          <ul className="flex list-disc flex-col gap-3 pl-5 marker:text-muted-foreground">
            <li>
              <strong className="font-medium">People in your groups</strong> see
              your name and photo, and every qaryz in the group with its amount,
              note, status, payments and dates. A declined request is visible
              only to the two people involved. Other members don’t see your
              email address.
            </li>
            <li>
              <strong className="font-medium">The other person in a one-on-one</strong>{" "}
              sees your name and photo, and every qaryz between the two of you.
              The name you typed for them when you sent the link is only ever
              shown to you.
            </li>
            <li>
              <strong className="font-medium">
                Anyone with a group’s invite link
              </strong>
              , even without signing in, sees the group’s name, how many people
              are in it, and the names and photos of up to six members. Apps that
              preview links, like Telegram, can show the group name and member
              count. Resetting the invite link from the group menu stops an old
              link from working.
            </li>
            <li>
              <strong className="font-medium">
                Anyone with a one-on-one’s link
              </strong>
              , until someone opens it, sees, even without signing in, the name
              and photo of whoever sent it and the qaryz it carries: the amount,
              currency and note. Apps that preview links only show the
              sender’s first name. The link stops working once someone opens
              it, and whoever sent it can reset or delete it before then.
            </li>
            <li>
              <strong className="font-medium">The services that run qaryz</strong>{" "}
              process data on our behalf, listed below. Their logs can include
              IP addresses and are kept for a limited time.
            </li>
          </ul>

          <div className="overflow-hidden rounded-xl border bg-card">
            <table className="w-full text-left text-sm">
              <caption className="sr-only">
                Services that process data for qaryz
              </caption>
              <thead className="border-b text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-medium">
                    Service
                  </th>
                  <th scope="col" className="px-4 py-3 font-medium">
                    What it’s for, and where
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {services.map((service) => (
                  <tr key={service.name} className="align-top">
                    <th scope="row" className="px-4 py-3 font-medium">
                      {service.name}
                    </th>
                    <td className="flex flex-col gap-0.5 px-4 py-3">
                      <span>{service.role}</span>
                      <span className="text-muted-foreground">{service.where}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>

        <Section id="google-data" title="How qaryz uses your Google information">
          <p>
            qaryz uses the name, email address and profile photo it receives
            from Google only to sign you in and to show you to the people in your
            groups. It doesn’t sell this information, use it for advertising, or
            share it with anyone other than the services above.
          </p>
          <p>
            qaryz’s use of information received from Google APIs adheres to the{" "}
            <a
              className="underline underline-offset-4"
              href="https://developers.google.com/terms/api-services-user-data-policy"
            >
              Google API Services User Data Policy
            </a>
            , including the Limited Use requirements.
          </p>
        </Section>

        <Section id="keeping-and-deleting" title="How long it’s kept, and deleting it">
          <p>Your data is kept for as long as you have an account.</p>
          <p>
            Leaving a group or a one-on-one removes you from it. The qaryz you
            were part of stay in its history for the others, without your name
            or photo. When the last person leaves, it and its history are
            deleted. Your personal yearly totals remain until you delete your
            account; they contain no notes, group details or other people’s
            identities. Deleting a one-on-one whose link nobody has opened yet
            deletes the qaryz it carried too.
          </p>
          <p>
            To get a copy of your data, correct it, or delete your account, email{" "}
            <a className="underline underline-offset-4" href={`mailto:${CONTACT}`}>
              {CONTACT}
            </a>{" "}
            from the Google address you sign in with. We’ll do it within 30
            days. Deleting your account removes your profile, sessions and group
            memberships; qaryz you were part of stay in your groups’ history
            without your name or photo.
          </p>
        </Section>

        <Section id="children" title="Children">
          <p>
            qaryz isn’t meant for children under 13, and we don’t knowingly
            collect their data.
          </p>
        </Section>

        <Section id="changes" title="Changes and contact">
          <p>
            When this page changes, the date at the top changes too. Questions
            or requests go to{" "}
            <a className="underline underline-offset-4" href={`mailto:${CONTACT}`}>
              {CONTACT}
            </a>
            .
          </p>
        </Section>
      </article>
    </SitePage>
  );
}

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4 leading-7 text-pretty">
      <h2 id={id} className="font-heading text-xl font-semibold tracking-tight">
        {title}
      </h2>
      {children}
    </section>
  );
}
