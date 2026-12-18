const id = /^[a-f0-9]{24}$/i;
const staffId = /^[a-zA-Z0-9_-]{1,100}$/;

export type AdminRoute =
  | { area: "organizations"; page: "list" | "create" }
  | { area: "campaigns"; page: "list" | "create" | "assign" | "edit" | "analysis"; id?: string }
  | { area: "staff"; page: "list" | "create" | "edit"; id?: string };

export function adminRoute(parts: string[]): AdminRoute | undefined {
  const [area = "organizations", item, action, ...extra] = parts;
  if (extra.length) return;
  if (area === "organizations" && !action && (!item || item === "create")) {
    return { area, page: item === "create" ? "create" : "list" };
  }
  if (area === "campaigns") {
    if (!action && !item) return { area, page: "list" };
    if (!action && (item === "create" || item === "assign")) return { area, page: item };
    if (id.test(item ?? "") && (action === "assign" || action === "edit" || action === "analysis")) {
      return { area, page: action, id: item };
    }
  }
  if (area === "staff") {
    if (!action && !item) return { area, page: "list" };
    if (!action && item === "create") return { area, page: item };
    if (staffId.test(item ?? "") && action === "edit") return { area, page: "edit", id: item };
  }
}
