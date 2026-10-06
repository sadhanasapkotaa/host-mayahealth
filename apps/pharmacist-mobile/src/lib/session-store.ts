import { createAuthStore } from "@mayahealth/store";
import type { StaffUser } from "@mayahealth/types";

export const staffSessionStore = createAuthStore<StaffUser>();
export const useStaffSession = staffSessionStore;
