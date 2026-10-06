import { createLanguageUtils, createLocalizedComponents } from "@mayahealth/i18n";
import { isLanguage, type AppLanguage } from "@mayahealth/i18n/core";
import { apiClient, getStoredValue, setStoredValue } from "./api-client";
import { staffSessionStore } from "./session-store";

const locale = createLanguageUtils("pharmacistAppLanguage", {
  load: async () => {
    if (!await apiClient.getStoredTokens()) return null;
    const result = await apiClient.request<{ preferredLanguage?: AppLanguage }>("/staff-auth/preferences");
    return isLanguage(result.preferredLanguage) ? result.preferredLanguage : null;
  },
  save: async preferredLanguage => {
    if (!await apiClient.getStoredTokens()) return;
    await apiClient.request("/staff-auth/preferences", { method: "PATCH", body: JSON.stringify({ preferredLanguage }) });
    const raw = await getStoredValue("staffUser");
    if (raw) await setStoredValue("staffUser", JSON.stringify({ ...JSON.parse(raw), preferredLanguage }));
  },
  subscribe: listener => staffSessionStore.subscribe((state, previous) => {
    if (state.user?.staffId !== previous.user?.staffId) listener();
  }),
});

export const { LanguageProvider, useLanguage, translateText } = locale;
export const { LocalizedText, LocalizedTextInput, LocalizedPressable, LanguageToggle } = createLocalizedComponents(useLanguage);
export type { AppLanguage };
