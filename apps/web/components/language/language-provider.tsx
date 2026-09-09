"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";

type Language = "en" | "ne";

type LanguageContextValue = {
  language: Language;
  setLanguage: (language: Language) => void;
  isNepali: boolean;
};

const LanguageContext = createContext<LanguageContextValue | null>(null);

const translations: Record<string, string> = {
  "Your care space": "तपाईंको स्वास्थ्य सेवा",
  "Health records": "स्वास्थ्य अभिलेख",
  Medications: "औषधिहरू",
  Family: "परिवार",
  Rewards: "पुरस्कारहरू",
  "Ask Maya": "मायालाई सोध्नुहोस्",
  Settings: "सेटिङहरू",
  "Need a hand?": "सहयोग चाहिन्छ?",
  "Contact support →": "सहयोगमा सम्पर्क गर्नुहोस् →",
  "Sign out": "साइन आउट",
  "Good morning,": "शुभ प्रभात,",
  "Your MayaHealth, thoughtfully organized in one secure place.":
    "तपाईंको MayaHealth, सुरक्षित स्थानमा व्यवस्थित रूपमा।",
  "At a glance": "एक नजरमा",
  "Your care history": "तपाईंको स्वास्थ्य इतिहास",
  Medication: "औषधि",
  "Taking now": "अहिले लिइरहनुभएको",
  "View all": "सबै हेर्नुहोस्",
  "4 days left": "४ दिन बाँकी",
  Ongoing: "निरन्तर",
  Loyalty: "निष्ठा",
  "Silver member": "सिल्भर सदस्य",
  "3 linked members": "३ जोडिएका सदस्य",
  "Privacy & trust": "गोपनीयता र विश्वास",
};

const originalTextCache = new WeakMap<Text, string>();

function translateText(text: string, language: Language) {
  if (language === "en") return text;
  return translations[text.trim()] ?? text;
}

function translateDocument(language: Language) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  let node: Node | null;
  while ((node = walker.nextNode())) nodes.push(node as Text);
  for (const textNode of nodes) {
    if (
      textNode.parentElement?.closest("script, style, input, textarea, select")
    )
      continue;
    if (!originalTextCache.has(textNode)) {
      originalTextCache.set(textNode, textNode.textContent ?? "");
    }
    const original = originalTextCache.get(textNode) ?? "";
    const translated = translateText(original, language);
    if (textNode.textContent !== translated) textNode.textContent = translated;
  }
}

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguage] = useState<Language>("en");

  useEffect(() => {
    translateDocument(language);
    const observer = new MutationObserver(() => translateDocument(language));
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    return () => observer.disconnect();
  }, [language]);

  const value = useMemo(
    () => ({ language, setLanguage, isNepali: language === "ne" }),
    [language],
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context)
    throw new Error("useLanguage must be used within LanguageProvider");
  return context;
}

export { translations };
