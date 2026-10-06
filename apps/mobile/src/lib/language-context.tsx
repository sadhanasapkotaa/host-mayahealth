import { createLanguageUtils, createLocalizedComponents } from "@mayahealth/i18n";
import { isLanguage, type AppLanguage } from "@mayahealth/i18n/core";
import { getSession, saveSession } from "./auth-storage";
import { updateProfile } from "@/services/auth.service";
import { customerSessionStore } from "./session-store";

const locale = createLanguageUtils("mayaAppLanguage", {
  load: async () => {
    const session = await getSession();
    return isLanguage(session?.member.preferredLanguage) ? session.member.preferredLanguage : null;
  },
  save: async preferredLanguage => {
    const session = await getSession();
    if (!session) return;
    const member = await updateProfile({ preferredLanguage });
    const latest = await getSession();
    if (latest) await saveSession({ ...latest, member });
    customerSessionStore.getState().setUser(member);
  },
  subscribe: listener => customerSessionStore.subscribe((state, previous) => {
    if (state.user?.mayaId !== previous.user?.mayaId) listener();
  }),
});

export const { LanguageProvider, useLanguage, translateText } = locale;
export const { LocalizedText, LocalizedTextInput, LocalizedPressable, LanguageToggle } = createLocalizedComponents(useLanguage);
export type { AppLanguage };
