import { CONTACT_EMAIL } from "@/config/env";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ProsePage } from "../components/Prose";

export default function PrivacyPage() {
  useDocumentTitle("Privacy policy");
  return (
    <ProsePage eyebrow="Legal" title="Privacy policy" updated="7 December 2026" intro="What this app stores, why, and for how long. In short: only what it needs to run your boards, no tracking, no advertising.">
      <section>
        <h2>What we store</h2>
        <ul>
          <li>Accounts: name, email address, a one-way hash of the password (never the password itself), role and the time of the last sign-in.</li>
          <li>Board records: boards, columns, labels, cards, checklists, comments and who is a member with which role.</li>
          <li>Activity and notifications: who created, changed, moved or commented on what and when, shown to the members of that board.</li>
          <li>Contact form messages: the name, email, optional company and the message you send.</li>
        </ul>
      </section>
      <section>
        <h2>In your browser</h2>
        <p>
          The app keeps your sign-in token, your light or dark choice, your board view (columns or list) and which page tours you have seen in your browser's local storage. There are
          no advertising or analytics cookies and no third-party trackers.
        </p>
      </section>
      <section>
        <h2>Why</h2>
        <p>Only to run the app: to sign you in, to show your boards to their members, to notify you when someone assigns or mentions you, to keep a record of changes, and to answer messages.</p>
      </section>
      <section>
        <h2>Where it is kept</h2>
        <p>
          The database (PostgreSQL) and the cache (Redis) are held by our hosting providers in the cloud. Connections are encrypted.
          Nothing is sold or shared for marketing.
        </p>
      </section>
      <section>
        <h2>The demo</h2>
        <p>
          The public demo boards are reset once a day: cards, comments and boards you add to them are removed. Do not enter real personal data in the
          demo.
        </p>
      </section>
      <section>
        <h2>How long</h2>
        <p>Your data stays while your account exists. Deleting your account (My account) removes your sign-in, comments, activity and notifications at once. Contact messages are deleted when no longer needed. Sign-in tokens expire after 7 days.</p>
      </section>
      <section>
        <h2>Your rights</h2>
        <p>
          You can change your name and delete your account yourself under My account. For anything else, write to{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </ProsePage>
  );
}
