import { ComingSoon } from "@/components/ui/comming-soon";

export default function FamilyPage() {
  return (
    <main className="space-y-6">
      <section>
        <p className="eyebrow">Family</p>

        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          Care for the people who matter
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          Keep the important parts of your family&apos;s care organized in one
          secure place.
        </p>
      </section>

      <ComingSoon
        title="Family care is coming soon"
        copy="We're preparing a simple way to connect family members, keep track
        of important health information, and make caring for one another easier."
      />
    </main>
  );
}
