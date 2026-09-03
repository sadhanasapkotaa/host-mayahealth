export function ComingSoon({ title, copy }: { title: string; copy: string }) {
  return (
    <article className="panel flex min-h-40 flex-col justify-between p-6">
      <div>
        <p className="eyebrow">Coming soon</p>
        <h3 className="mt-3 font-serif text-2xl">{title}</h3>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">{copy}</p>
      </div>
      <span className="mt-5 text-xs font-semibold text-primary">
        We&apos;re preparing this for you
      </span>
    </article>
  );
}
