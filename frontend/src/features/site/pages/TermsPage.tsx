import { CONTACT_EMAIL } from "@/config/env";
import { useDocumentTitle } from "@/hooks/useDocumentTitle";
import { ProsePage } from "../components/Prose";

export default function TermsPage() {
  useDocumentTitle("Terms of use");
  return (
    <ProsePage eyebrow="Legal" title="Terms of use" updated="7 December 2026" intro="Plain terms for using Task-Manager and its public demo.">
      <section>
        <h2>The service</h2>
        <p>
          Task-Manager is a portfolio project that shows a real-time team task board. It is provided as it is, without a guarantee that it is
          free of errors or always available.
        </p>
      </section>
      <section>
        <h2>The demo</h2>
        <ul>
          <li>The demo accounts are shared by every visitor and the demo boards are reset once a day.</li>
          <li>Do not enter real customer data, passwords or anything private on the demo boards: other visitors can read them.</li>
          <li>Demo account names and passwords cannot be changed and the demo accounts cannot be deleted, so the next visitor can sign in too.</li>
        </ul>
      </section>
      <section>
        <h2>Fair use</h2>
        <ul>
          <li>Do not try to break, overload or get around the security of the app or its servers.</li>
          <li>Do not use comments, boards or the contact form to send spam or anything unlawful. Accounts that do are suspended.</li>
          <li>Sign-in and the contact form are rate-limited; repeated abuse is blocked.</li>
        </ul>
      </section>
      <section>
        <h2>Your content</h2>
        <p>What you put on your boards is yours. Members of a board can see it; nobody else can, including the platform admins.</p>
      </section>
      <section>
        <h2>Liability</h2>
        <p>To the extent the law allows, we are not liable for any loss that comes from using the app or the demo.</p>
      </section>
      <section>
        <h2>Contact</h2>
        <p>
          Questions about these terms:{" "}
          <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary hover:underline">
            {CONTACT_EMAIL}
          </a>
          .
        </p>
      </section>
    </ProsePage>
  );
}
