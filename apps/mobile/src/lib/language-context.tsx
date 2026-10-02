import {
  createLanguageUtils,
  createLocalizedComponents,
  type AppLanguage,
} from "@mayahealth/i18n";

const customerTranslations: Record<string, string> = {
  "Your care, connected.": "तपाईंको हेरचाह, सँगसँगै।",
  "Your personal health space for staying connected with your care, activities, and Maya.":
    "आफ्नो हेरचाह, गतिविधि र मायासँग जोडिइरहन तपाईंको व्यक्तिगत स्वास्थ्य स्थान।",
  "Use your phone number and password to continue.":
    "अगाडि बढ्न आफ्नो फोन नम्बर र पासवर्ड प्रयोग गर्नुहोस्।",
  "Enter a valid 10-digit mobile number.":
    "१० अङ्कको मान्य मोबाइल नम्बर लेख्नुहोस्।",
  "Enter your password.": "आफ्नो पासवर्ड लेख्नुहोस्।",
  "Your care space": "तपाईंको हेरचाह स्थान",
  "Your health information, thoughtfully together.":
    "तपाईंको स्वास्थ्य जानकारी, एकै ठाउँमा।",
  MAYAID: "माया आईडी",
  "Hide ID": "आईडी लुकाउनुहोस्",
  "Show ID": "आईडी देखाउनुहोस्",
  "MayaHealth member": "MayaHealth सदस्य",
  "Show QR": "QR देखाउनुहोस्",
  "Your health overview": "तपाईंको स्वास्थ्य विवरण",
  Records: "रेकर्डहरू",
  Medicines: "औषधिहरू",
  Allergies: "एलर्जीहरू",
  "Recent activity": "हालैका गतिविधि",
  " records": " रेकर्डहरू",
  "Your recent health activity will appear here.":
    "तपाईंका हालैका स्वास्थ्य गतिविधि यहाँ देखिनेछन्।",
  "We couldn't load your health overview.":
    "तपाईंको स्वास्थ्य विवरण लोड गर्न सकिएन।",
  MAYAHEALTH: "माया हेल्थ",
  "Your care QR": "तपाईंको हेरचाह QR",
  "Close QR code": "QR कोड बन्द गर्नुहोस्",
  "Show my QR code": "मेरो QR कोड देखाउनुहोस्",
  "Show my ID": "मेरो आईडी देखाउनुहोस्",
  "Hide my ID": "मेरो आईडी लुकाउनुहोस्",
  "Show this code to securely identify your MayaHealth profile.":
    "आफ्नो MayaHealth प्रोफाइल सुरक्षित रूपमा पहिचान गर्न यो कोड देखाउनुहोस्।",
  "YOUR JOURNEY": "तपाईंको यात्रा",
  Activities: "गतिविधिहरू",
  "Small steps can make a meaningful difference to your health.":
    "साना कदमले तपाईंको स्वास्थ्यमा अर्थपूर्ण सुधार ल्याउन सक्छ।",
  "YOUR REWARDS": "तपाईंका पुरस्कार",
  "Your journey": "तपाईंको यात्रा",
  " points earned": " पोइन्ट कमाइयो",
  "points earned": "पोइन्ट कमाइयो",
  "Unable to load your activity right now.":
    "अहिले तपाईंको गतिविधि लोड गर्न सकिएन।",
  "Your check-in was saved.": "तपाईंको दैनिक जाँच सुरक्षित भयो।",
  "We couldn't save your check-in.":
    "तपाईंको दैनिक जाँच सुरक्षित गर्न सकिएन।",
  "Health records": "स्वास्थ्य रेकर्डहरू",
  "No records yet. Start with a daily check-in.":
    "अहिलेसम्म रेकर्ड छैन। दैनिक जाँचबाट सुरु गर्नुहोस्।",
  "Log today's check-in": "आजको दैनिक जाँच लेख्नुहोस्",
  "YOUR HEALTH COMPANION": "तपाईंको स्वास्थ्य साथी",
  "Ask Maya": "मायालाई सोध्नुहोस्",
  "Thoughtful guidance for the questions that matter to you.":
    "तपाईंका महत्त्वपूर्ण प्रश्नका लागि उपयोगी मार्गदर्शन।",
  "MAYA · HERE TO HELP": "माया · सहयोगका लागि तयार",
  "What's on your mind?": "तपाईं के जान्न चाहनुहुन्छ?",
  "Ask about symptoms, medicines, healthy habits, or simply learn more about your health.":
    "लक्षण, औषधि, स्वस्थ बानी वा आफ्नो स्वास्थ्यबारे सोध्नुहोस्।",
  "You could ask": "तपाईं यी कुरा सोध्न सक्नुहुन्छ",
  "How can I improve my sleep?": "म कसरी राम्रो निद्रा लिन सक्छु?",
  "What should I know about my medicines?":
    "मैले आफ्ना औषधिबारे के जान्नुपर्छ?",
  "Help me understand my symptoms": "मेरा लक्षण बुझ्न मद्दत गर्नुहोस्",
  "Maya is ready whenever you are.": "तपाईं तयार हुँदा माया पनि तयार छिन्।",
  "Maya is thinking…": "माया सोच्दैछिन्…",
  "Maya is unavailable right now. Please try again.":
    "अहिले माया उपलब्ध छैनन्। फेरि प्रयास गर्नुहोस्।",
  "Ask Maya anything...": "मायालाई केही पनि सोध्नुहोस्...",
  "Maya provides general health information and is not a substitute for professional medical care.":
    "मायाले सामान्य स्वास्थ्य जानकारी दिन्छिन्, तर व्यावसायिक स्वास्थ्य सेवाको विकल्प होइनन्।",
  "YOUR ACCOUNT": "तपाईंको खाता",
  "Active member": "सक्रिय सदस्य",
  "Edit profile": "प्रोफाइल सम्पादन",
  "Personal information": "व्यक्तिगत जानकारी",
  "Email address": "इमेल ठेगाना",
  "Preferred language": "रुचाइएको भाषा",
  English: "अङ्ग्रेजी",
  "Your information is private.": "तपाईंको जानकारी गोप्य छ।",
  "MayaHealth keeps your health information secure.":
    "MayaHealth ले तपाईंको स्वास्थ्य जानकारी सुरक्षित राख्छ।",
  "Unable to save": "सुरक्षित गर्न सकिएन",
  "MayaHealth · Version 1.0.0": "MayaHealth · संस्करण १.०.०",
};

const {
  LanguageProvider,
  useLanguage,
  translateText,
} = createLanguageUtils("mayaMobileAppLanguage", customerTranslations);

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
