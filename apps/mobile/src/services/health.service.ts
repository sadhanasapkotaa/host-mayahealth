import { api } from "@/lib/api/client";
import type { CampaignOffer } from "@mayahealth/types/campaign";
import type {
    AskMayaResponse,
    HealthOverview,
    HealthRecord,
    Medication,
    MemberIdentity,
    RecordPayload,
    Rewards,
} from "@/types/auth";

export async function getMemberIdentity() {
  const response = await api.get<MemberIdentity>("/members/me");
  return response.data;
}

export async function getHealthOverview() {
  const response = await api.get<HealthOverview>("/health/overview");
  return response.data;
}

export async function getHealthRecords() {
  const response = await api.get<HealthRecord[]>("/health/records");
  return response.data;
}

export async function createHealthRecord(payload: RecordPayload) {
  const response = await api.post<HealthRecord>("/health/records", payload);
  return response.data;
}

export async function getRewards() {
  const response = await api.get<Rewards>("/health/rewards");
  return response.data;
}

export async function getCampaignOffers(signal?: AbortSignal) {
  const response = await api.get<CampaignOffer[]>("/members/me/offers", { signal });
  return response.data;
}

export async function getMedications() {
  const response = await api.get<Medication[]>("/health/medications");
  return response.data;
}

export async function askMaya(question: string) {
  const response = await api.post<AskMayaResponse>("/ai/ask", { question });
  return response.data.answer;
}
