"use client";

import { createContext, type ComponentProps, type ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { I18nextProvider } from "react-i18next";
import { createI18n, isLanguage, localize as translate, type AppLanguage } from "@mayahealth/i18n/core";
import { api, tokenStore } from "@/lib/api/client";
import { getMember, updateStoredMember } from "@/lib/auth/session";
import type { Member } from "@/types";

const LanguageContext = createContext<{
  language: AppLanguage;
  setLanguage: (language: AppLanguage) => void;
  localize: (value: string | undefined) => string;
  isNepali: boolean;
} | null>(null);

export function LanguageProvider({ initialLanguage, hasSavedChoice, children }: { initialLanguage: AppLanguage; hasSavedChoice: boolean; children: ReactNode }) {
  const [language, setLanguageState] = useState(initialLanguage);
  const instance = useMemo(() => createI18n(language), [language]);
  const choice = useRef(hasSavedChoice);
  const current = useRef(language);
  const queue = useRef(Promise.resolve());
  const persist = useCallback((next: AppLanguage) => {
    document.cookie = `maya_locale=${next}; Path=/; Max-Age=31536000; SameSite=Lax${location.protocol === "https:" ? "; Secure" : ""}`;
    document.documentElement.lang = next;
  }, []);
  const sync = useCallback((next: AppLanguage) => {
    queue.current = queue.current.catch(() => undefined).then(async () => {
      if (!tokenStore.access) return;
      const member = await api<Member>("/members/me", { method: "PATCH", body: JSON.stringify({ preferredLanguage: next }) });
      updateStoredMember({ ...getMember(), ...member, preferredLanguage: next } as Member);
    }).catch(() => undefined);
  }, []);
  const setLanguage = useCallback((next: AppLanguage) => {
    choice.current = true;
    current.current = next;
    persist(next);
    setLanguageState(next);
    sync(next);
  }, [persist, sync]);

  useEffect(() => {
    persist(current.current);
    const restoreProfile = () => {
      const member = getMember();
      if (!member) return;
      if (choice.current) sync(current.current);
      else if (isLanguage(member.preferredLanguage)) {
        current.current = member.preferredLanguage;
        persist(member.preferredLanguage);
        const timer = setTimeout(() => setLanguageState(current.current), 0);
        return () => clearTimeout(timer);
      }
    };
    const cleanup = restoreProfile();
    window.addEventListener("maya-session-changed", restoreProfile);
    return () => { cleanup?.(); window.removeEventListener("maya-session-changed", restoreProfile); };
  }, [persist, sync]);
  const localize = useCallback((value: string | undefined) => value === undefined ? "" : translate(instance, value), [instance]);
  const value = useMemo(() => ({ language, setLanguage, localize, isNepali: language === "ne" }), [language, setLanguage, localize]);
  // pnpm gives identical i18next versions separate peer type identities.
  return <I18nextProvider i18n={instance as unknown as ComponentProps<typeof I18nextProvider>["i18n"]}><LanguageContext.Provider value={value}>{children}</LanguageContext.Provider></I18nextProvider>;
}

export function useLanguage() {
  const value = useContext(LanguageContext);
  if (!value) throw new Error("language provider missing");
  return value;
}

export function LocalizedValue({ value }: { value: ReactNode }) {
  const { localize } = useLanguage();
  if (typeof value === "string") return <>{localize(value)}</>;
  if (Array.isArray(value)) return <>{value.map((item, index) => <LocalizedValue key={index} value={item} />)}</>;
  return <>{value}</>;
}
