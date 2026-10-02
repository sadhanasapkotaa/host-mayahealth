import {
  createLanguageUtils,
  createLocalizedComponents,
  type AppLanguage,
} from "@mayahealth/i18n";

const pharmacistTranslations: Record<string, string> = {
  "Add a team member": "टोली सदस्य थप्नुहोस्",
  "Add staff": "कर्मचारी थप्नुहोस्",
  "Create a temporary staff login for someone at this pharmacy.":
    "यस फार्मेसीका कर्मचारीका लागि अस्थायी लगइन बनाउनुहोस्।",
  "Create staff account": "कर्मचारी खाता बनाउनुहोस्",
  "Everyone added to this pharmacy appears here.":
    "यस फार्मेसीमा थपिएका सबै कर्मचारी यहाँ देखिन्छन्।",
  "Secure Pharmacy Management": "सुरक्षित फार्मेसी व्यवस्थापन",
  "Staff profile": "कर्मचारी प्रोफाइल",
  "Pharmacy staff portal": "फार्मेसी कर्मचारी पोर्टल",
  "Pharmacist Workspace": "फार्मासिस्ट कार्यक्षेत्र",
  "Pharmacist workspace": "फार्मासिस्ट कार्यक्षेत्र",
  "Pharmacy Name": "फार्मेसीको नाम",
  "Pharmacy ID": "फार्मेसी आईडी",
  "Staff ID": "कर्मचारी आईडी",
  "Staff member name": "कर्मचारीको नाम",
  "Staff list": "कर्मचारी सूची",
  "CUSTOMER LOOKUP": "ग्राहक खोज्नुहोस्",
  "Find Customer": "ग्राहक खोज्नुहोस्",
  "Find a customer or enroll a new one to record their purchase.":
    "ग्राहक खोज्नुहोस् वा नयाँ दर्ता गरी खरिद रेकर्ड गर्नुहोस्।",
  "Find customer": "ग्राहक खोज्नुहोस्",
  "Enroll New Customer": "नयाँ ग्राहक दर्ता",
  "CUSTOMER VISIT": "ग्राहक भ्रमण",
  "CONSENT": "सहमति",
  "PRESCRIPTION": "प्रिस्क्रिप्सन",
  "DIAGNOSTIC NOTES": "जाँचसम्बन्धी टिप्पणी",
  "HEALTH CHECK": "स्वास्थ्य जाँच",
  "HEALTH SNAPSHOT": "स्वास्थ्य विवरण",
  "HOSPITAL & DOCTOR": "अस्पताल र डाक्टर",
  "STAFF PROFILE": "कर्मचारी प्रोफाइल",
  "SECURE STAFF ACCESS": "सुरक्षित कर्मचारी पहुँच",
  "TODAY'S ACTIVITY": "आजको गतिविधि",
  "BASIC SCREENING": "सामान्य स्वास्थ्य जाँच",
  "OTP VERIFICATION": "ओटीपी पुष्टि",
  "REDEEM POINTS": "पोइन्ट रिडिम",
  "A six-digit code has been sent by SMS. Ask the customer to read it":
    "एसएमएसबाट 6 अङ्कको कोड पठाइएको छ। ग्राहकलाई कोड सुनाउन भन्नुहोस्",
  "to you.": "।",
  "Staff account created. Temporary password: Maya-Temp-2026. Share it securely with":
    "कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: Maya-Temp-2026। सुरक्षित रूपमा साझा गर्नुहोस्:",
  "Search by phone number. If they are already":
    "फोन नम्बरबाट खोज्नुहोस्। उहाँ दर्ता भइसक्नुभएको छ भने",
  "enrolled, record today's medicines without":
    "आजको औषधि रेकर्ड गर्नुहोस्,",
  "repeating consent.": "सहमति दोहोर्‍याउनु पर्दैन।",
  "Sign in to look up a customer, enroll a new member, and record":
    "ग्राहक खोज्न, नयाँ सदस्य दर्ता गर्न र आजको औषधि रेकर्ड गर्न साइन इन गर्नुहोस्।",
  "today's medication.": "आजको औषधि।",
  "Record the customer's measurements before starting the":
    "खरिद सुरु गर्नुअघि ग्राहकको मापन रेकर्ड गर्नुहोस्",
  "purchase.": "खरिद।",
  "Maya Points are calculated automatically at 1% of the":
    "योग्य बिलको 1% का दरले माया पोइन्ट स्वतः गणना हुन्छ।",
  "eligible bill.": "योग्य बिल।",
  "The health check has been recorded successfully. Would you":
    "स्वास्थ्य जाँच सफलतापूर्वक रेकर्ड भयो। के तपाईं",
  "like to purchase medication too?": "औषधि पनि खरिद गर्न चाहनुहुन्छ?",
  "The last attempt did not finish. Tap 'Try again' to":
    "अघिल्लो प्रयास पूरा भएन। त्यही फोटो फेरि स्क्यान गर्न",
  "re-scan the same image.": "'फेरि प्रयास गर्नुहोस्' थिच्नुहोस्।",
  "The medication purchase has been recorded successfully. Would":
    "औषधि खरिद सफलतापूर्वक रेकर्ड भयो। के तपाईं",
  "you also like to have a health check?":
    "स्वास्थ्य जाँच पनि गर्न चाहनुहुन्छ?",
  "Upload a prescription to pre-fill the medication details, or enter":
    "औषधिको विवरण स्वतः भर्न प्रिस्क्रिप्सन अपलोड गर्नुहोस् वा",
  "them manually.": "आफैँ लेख्नुहोस्।",
  "Verify the customer first. 100 points equals NPR 100, with a maximum":
    "पहिले ग्राहक पुष्टि गर्नुहोस्। 100 पोइन्ट बराबर NPR 100 हुन्छ र बढीमा",
  "of 50% of the bill.": "बिलको 50% सम्म रिडिम गर्न सकिन्छ।",
  "We only use this information to help you":
    "हामी यो जानकारी तपाईंलाई मद्दत गर्न मात्र प्रयोग गर्छौँ",
  "serve the customer and keep their health records safe.":
    "ग्राहकलाई सेवा दिन र स्वास्थ्य अभिलेख सुरक्षित राख्न।",
  "A six-digit code has been sent by SMS. Ask the customer to read it to you.":
    "एसएमएसबाट 6 अङ्कको कोड पठाइएको छ। ग्राहकलाई कोड सुनाउन भन्नुहोस्।",
  "Staff account created. Temporary password: Maya-Temp-2026. Share it securely with customer.":
    "कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: Maya-Temp-2026। ग्राहकसँग सुरक्षित रूपमा साझा गर्नुहोस्।",
  "Staff account created. Temporary password: Maya-Temp-2026. Share it":
    "कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: Maya-Temp-2026। सुरक्षित रूपमा साझा गर्नुहोस्",
  "securely with": "सँग",
  "customer.": "ग्राहक।",
};

const {
  LanguageProvider,
  useLanguage,
  translateText,
} = createLanguageUtils("pharmacistAppLanguage", pharmacistTranslations);

const {
  LocalizedText,
  LocalizedTextInput,
  LocalizedPressable,
  LanguageToggle,
} = createLocalizedComponents(useLanguage);

export type { AppLanguage };
export {
  LanguageProvider,
  useLanguage,
  translateText,
  LocalizedText,
  LocalizedTextInput,
  LocalizedPressable,
  LanguageToggle,
};
