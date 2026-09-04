import { ComingSoon } from "@/components/ui/comming-soon";

export default function MedicationsPage() {
  return (
    <main className="space-y-6">
      <section>
        <p className="eyebrow">Medications</p>

        <h1 className="mt-2 font-serif text-3xl tracking-tight sm:text-4xl">
          Keep your medications organized
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">
          A clearer way to keep track of the medicines that are part of your
          care.
        </p>
      </section>

      <ComingSoon
        title="Your medication space is on the way"
        copy="We're building a simple medication experience to help you keep
        prescriptions, schedules, and important medication details organized."
      />
    </main>
  );
}
