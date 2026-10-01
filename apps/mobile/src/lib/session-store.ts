import { createAuthStore } from "@mayahealth/store";
import type { Member } from "@mayahealth/types";

export const customerSessionStore = createAuthStore<Member>();
export const useCustomerSession = customerSessionStore;
