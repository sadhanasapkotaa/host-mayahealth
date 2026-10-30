import { create } from "zustand";
import { randomUUID } from "expo-crypto";
import { staffSessionStore } from "./session-store";

export type EnrollmentDraft = { name: string; values: Record<string, string> };
type EnrollmentState = {
  requestId: string | null;
  phone: string;
  proof: string | null;
  proofExpiresAt: number;
  resendAt: number;
  codeExpiresAt: number;
  draft: EnrollmentDraft | null;
};
const empty: EnrollmentState = {
  requestId: null,
  phone: "",
  proof: null,
  proofExpiresAt: 0,
  resendAt: 0,
  codeExpiresAt: 0,
  draft: null,
};
export const enrollmentStore = create<EnrollmentState>(() => ({ ...empty }));
export function clearEnrollment() {
  enrollmentStore.setState({ ...empty });
}
export function beginEnrollment(phone: string) {
  if (
    enrollmentStore.getState().phone !== phone ||
    !enrollmentStore.getState().requestId
  ) {
    enrollmentStore.setState({ ...empty, phone, requestId: randomUUID() });
  }
  return enrollmentStore.getState();
}
staffSessionStore.subscribe((state, previous) => {
  if (
    state.user?.staffId !== previous.user?.staffId ||
    state.user?.pharmacyId !== previous.user?.pharmacyId
  )
    clearEnrollment();
});
