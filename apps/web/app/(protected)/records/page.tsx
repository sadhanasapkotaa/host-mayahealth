"use client";

import { useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api/client";
import type { HealthRecord } from "@/types";

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(value));
}

export default function RecordsPage() {
  const [records, setRecords] = useState<HealthRecord[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  useEffect(() => {
    api<HealthRecord[]>("/health/records")
      .then(setRecords)
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(
    () =>
      records.filter((record) =>
        `${record.title} ${record.type}`
          .toLowerCase()
          .includes(query.toLowerCase()),
      ),
    [records, query],
  );

  return (
    <div className="mx-auto max-w-5xl">
      <header className="mb-10 flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="eyebrow">Your care history</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight sm:text-5xl">
            Medical records
          </h1>
          <p className="mt-3 max-w-xl text-base leading-7 text-muted-foreground">
            A secure, organized view of the information that shapes your care.
          </p>
        </div>
        <label className="flex w-full max-w-xs flex-col gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          <span>Find a record</span>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search records"
            className="h-11 rounded-xl border border-border bg-card px-4 text-sm font-normal normal-case tracking-normal text-foreground outline-none transition focus:border-primary"
          />
        </label>
      </header>
      {loading ? (
        <div
          className="flex flex-col gap-3"
          aria-label="Loading medical records"
        >
          {[1, 2, 3].map((item) => (
            <div key={item} className="panel h-24 animate-pulse" />
          ))}
        </div>
      ) : error ? (
        <div role="alert" className="panel p-8 text-sm text-destructive">
          We couldn&apos;t load your records right now. Please try again.
        </div>
      ) : filtered.length === 0 ? (
        <div className="panel flex flex-col items-center px-6 py-20 text-center">
          <p className="eyebrow">Nothing here yet</p>
          <h2 className="mt-3 font-serif text-2xl">
            Your records will appear here
          </h2>
          <p className="mt-3 max-w-md text-sm leading-6 text-muted-foreground">
            When a record is added to your MayaHealth profile, you&apos;ll be
            able to securely review it from this space.
          </p>
        </div>
      ) : (
        <section aria-label="Medical records" className="flex flex-col gap-3">
          {filtered.map((record) => (
            <article
              key={record._id}
              className="panel flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:px-6"
            >
              <div>
                <p className="text-base font-semibold">{record.title}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {record.type}
                </p>
              </div>
              <time
                dateTime={record.recordDate}
                className="text-sm text-muted-foreground"
              >
                {formatDate(record.recordDate)}
              </time>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
