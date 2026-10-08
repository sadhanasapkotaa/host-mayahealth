import Link from "next/link";
import { LocalizedValue } from "@/components/language/language-provider";

// Public landing page reveals no inviter identity or account details.
// The authenticated invitation inbox verifies the recipient's phone number.
export default function FamilyInvitePage() {
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 p-8">
      <h1 className="text-3xl">
        <LocalizedValue value="web-family:invitation_title" />
      </h1>
      <p>
        <LocalizedValue value="web-family:invitation_instructions" />
      </p>
      <p>
        <LocalizedValue value="web-family:privacy" />
      </p>
      <Link href="/login?next=family" className="rounded-lg border p-3">
        <LocalizedValue value="web-family:sign_in_register" />
      </Link>
      <Link href="/family">
        <LocalizedValue value="web-family:review_invitations" />
      </Link>
    </main>
  );
}
