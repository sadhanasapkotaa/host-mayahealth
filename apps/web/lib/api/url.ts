export function apiUrl(path: string) {
  const base = process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (!base) throw new Error("Set NEXT_PUBLIC_API_BASE_URL before building the web app.");
  return `${base.replace(/\/+$/, "")}/${path.replace(/^\/+/, "")}`;
}
