import type { Metadata } from "next";
import { LocalizedValue } from "@/components/language/language-provider";

// Opened by scanning the QR code in the MayaHealth member app. No login: access
// is controlled by the signed, expiring token in the URL. Only a limited card
// is shown (never contact details or address).
export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

type Card = {
  fullName: string;
  mayaId: string;
  age: number | null;
  gender: "female" | "male" | "other" | "prefer_not_to_say" | null;
  bloodGroup: string | null;
};
type Result =
  | { state: "ok"; card: Card }
  | { state: "expired" | "invalid" | "error" };


async function loadCard(token: string): Promise<Result> {
  const apiUrl = process.env.NEXT_PUBLIC_API_BASE_URL;
  if (!apiUrl) return { state: "error" };
  try {
    const response = await fetch(
      `${apiUrl}/members/card/${encodeURIComponent(token)}`,
      { cache: "no-store" },
    );
    if (response.ok) return { state: "ok", card: await response.json() };
    if (response.status === 410) return { state: "expired" };
    if (response.status === 404 || response.status === 400)
      return { state: "invalid" };
    return { state: "error" };
  } catch {
    return { state: "error" };
  }
}

export default async function MemberCardPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const result = await loadCard(token);

  if (result.state !== "ok") {
    return (
      <main className="mx-auto flex w-full max-w-xl flex-col gap-3 p-6">
        <h1 className="text-2xl font-semibold">
          <LocalizedValue value={`common:card_${result.state}_title`} />
        </h1>
        <p className="text-muted-foreground">
          <LocalizedValue value={`common:card_${result.state}_body`} />
        </p>
      </main>
    );
  }

  const { card } = result;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-4 p-6">
      <header className="flex flex-col gap-1">
        <p className="text-sm text-muted-foreground">
          <LocalizedValue value="common:card_title" />
        </p>
        <h1 className="text-3xl font-semibold text-balance">{card.fullName}</h1>
        <p className="text-sm text-muted-foreground">
          <LocalizedValue value="common:card_shared_note" />
        </p>
      </header>

      <section className="grid grid-cols-2 gap-3 rounded-2xl border bg-card p-5">
        <Fact label="common:card_maya_id" className="col-span-2">
          {card.mayaId}
        </Fact>
        <Fact label="common:card_age">
          {card.age ?? <LocalizedValue value="common:card_none_recorded" />}
        </Fact>
        <Fact label="common:gender">
          {card.gender ? (
            <LocalizedValue value={`common:gender_${card.gender}`} />
          ) : (
            <LocalizedValue value="common:card_none_recorded" />
          )}
        </Fact>
        <Fact label="common:blood_group">
          {card.bloodGroup ?? (
            <LocalizedValue value="common:card_none_recorded" />
          )}
        </Fact>
      </section>


    </main>
  );
}

function Fact({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={className}>
      <p className="text-sm text-muted-foreground">
        <LocalizedValue value={label} />
      </p>
      <p className="text-lg font-semibold">{children}</p>
    </div>
  );
}
