import { ComingSoon } from "@/components/ui/comming-soon";

export default function RewardPage() {
  return (
    <main className="space-y-6">
      <section>
        <p className="eyebrow">Rewards</p>

        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          Small steps deserve to be celebrated
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Your progress matters. We&apos;re creating a rewards experience that
          makes healthy actions feel a little more meaningful.
        </p>
      </section>

      <ComingSoon
        title="Rewards are coming soon"
        copy="We're working on a thoughtful way to recognize your progress and
        celebrate the healthy steps you take along your care journey."
      />
    </main>
  );
}
