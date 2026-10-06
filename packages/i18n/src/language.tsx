import { createContext, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";
import { I18nextProvider } from "react-i18next";
import * as SecureStore from "expo-secure-store";
import { getLocales } from "expo-localization";
import { createI18n, createTranslator, isLanguage, localize, resolveLanguage, type AppLanguage } from "./core";

export type { AppLanguage } from "./core";
type ProfileSync = {
  load?: () => Promise<AppLanguage | null>;
  save?: (language: AppLanguage) => Promise<void>;
  subscribe?: (listener: () => void) => () => void;
};

export function createLanguageUtils(storageKey: string, profile: ProfileSync = {}) {
  let activeLanguage: AppLanguage = "en";
  const translators = { en: createTranslator("en"), ne: createTranslator("ne") };
  const translateText = (value: string, language: AppLanguage = activeLanguage) => translators[language](value);
  const LanguageContext = createContext<{
    language: AppLanguage;
    isReady: boolean;
    setLanguage: (language: AppLanguage) => void;
    t: (value: string) => string;
  } | null>(null);

  function LanguageProvider({ children }: { children: ReactNode }) {
    const [language, setLanguageState] = useState<AppLanguage>("en");
    const [isReady, setIsReady] = useState(false);
    const choice = useRef<AppLanguage | null>(null);
    const queue = useRef(Promise.resolve());
    const instance = useMemo(() => createI18n(language), [language]);
    const persist = useCallback((next: AppLanguage) => {
      queue.current = queue.current.catch(() => undefined).then(async () => {
        if (Platform.OS === "web") window.localStorage.setItem(storageKey, next);
        else await SecureStore.setItemAsync(storageKey, next);
      }).then(() => profile.save?.(next)).catch(() => undefined);
    }, []);

    useEffect(() => {
      let mounted = true;
      let hydrated = false;
      const load = async () => {
        let saved: string | null = null;
        try { saved = Platform.OS === "web" ? window.localStorage.getItem(storageKey) : await SecureStore.getItemAsync(storageKey); } catch { /* device locale remains available without storage. */ }
        choice.current = isLanguage(saved) ? saved : null;
        let remote: AppLanguage | null = null;
        try { if (!choice.current) remote = await profile.load?.() ?? null; } catch { /* an offline device retains its choice. */ }
        if (!mounted) return;
        const next = resolveLanguage(choice.current ?? remote, getLocales()[0]?.languageTag);
        activeLanguage = next;
        setLanguageState(next);
        setIsReady(true);
        hydrated = true;
        if (choice.current) persist(next);
      };
      void load();
      const unsubscribe = profile.subscribe?.(() => {
        if (!hydrated) return;
        void profile.load?.().then(remote => {
          if (!mounted) return;
          if (choice.current) persist(choice.current);
          else if (remote) { activeLanguage = remote; setLanguageState(remote); }
        }).catch(() => undefined);
      });
      return () => { mounted = false; unsubscribe?.(); };
    }, [persist]);

    const setLanguage = useCallback((next: AppLanguage) => {
      activeLanguage = next;
      choice.current = next;
      setLanguageState(next);
      persist(next);
    }, [persist]);
    const t = useCallback((value: string) => localize(instance, value), [instance]);
    const value = useMemo(() => ({ language, isReady, setLanguage, t }), [language, isReady, setLanguage, t]);
    return <I18nextProvider i18n={instance}><LanguageContext.Provider value={value}>{children}</LanguageContext.Provider></I18nextProvider>;
  }

  function useLanguage() {
    const context = useContext(LanguageContext);
    if (!context) throw new Error("language provider missing");
    return context;
  }
  return { LanguageProvider, useLanguage, translateText };
}
