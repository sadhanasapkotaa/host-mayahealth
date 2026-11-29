import type { Medication } from "./customer.js";

// Medicine schedules follow the clinic's Nepal time zone on every device.
export function nextDose(
  medicine: Partial<Medication>,
  now = new Date(),
): Date | null {
  if (medicine.status === "inactive") return null;
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kathmandu",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => parts.find((p) => p.type === type)?.value;
  const today = `${part("year")}-${part("month")}-${part("day")}`;
  const start = medicine.startDate?.slice(0, 10);
  const end = medicine.endDate?.slice(0, 10);
  let day = start && start > today ? start : today;
  const times = [...(medicine.times ?? [])]
    .filter((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time))
    .sort();
  if (!times.length || (end && end < day)) return null;
  for (let attempt = 0; attempt < 2; attempt++) {
    for (const time of times) {
      const date = new Date(`${day}T${time}:00+05:45`);
      if (date >= now && (!end || day <= end)) return date;
    }
    day = new Date(new Date(`${day}T00:00:00Z`).getTime() + 86400000)
      .toISOString()
      .slice(0, 10);
  }
  return null;
}

export function validMedicineSchedule(draft: {
  times: string;
  startDate: string;
  endDate: string;
  refillDate: string;
  quantity: string;
  refillsRemaining: string;
}): boolean {
  const times = draft.times
    .split(",")
    .map((time) => time.trim())
    .filter(Boolean);
  return (
    times.length <= 24 &&
    times.every((time) => /^([01]\d|2[0-3]):[0-5]\d$/.test(time)) &&
    [draft.startDate, draft.endDate, draft.refillDate].every(
      (date) =>
        !date ||
        (/^\d{4}-\d{2}-\d{2}$/.test(date) &&
          Number.isFinite(new Date(date).getTime()) &&
          new Date(date).toISOString().slice(0, 10) === date),
    ) &&
    (!draft.startDate || !draft.endDate || draft.startDate <= draft.endDate) &&
    [draft.quantity, draft.refillsRemaining].every(
      (value) =>
        !value || (/^\d+$/.test(value) && Number.isSafeInteger(Number(value))),
    )
  );
}
