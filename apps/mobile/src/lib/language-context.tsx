import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";

export type AppLanguage = "en" | "ne";

const translations: Record<string, string> = {
  "Activity details": "गतिविधिको विवरण",
  "A complete view of today's pharmacy activity.":
    "आजको फार्मेसी गतिविधिको पूरा विवरण।",
  "A six-digit code has been sent by SMS. Ask the customer to read it to you.":
    "एसएमएसबाट 6 अङ्कको कोड पठाइएको छ। ग्राहकलाई कोड सुनाउन भन्नुहोस्।",
  "Add a team member": "टोली सदस्य थप्नुहोस्",
  "Add staff": "कर्मचारी थप्नुहोस्",
  "Access your hospital visits, test results and medical history.":
    "आफ्ना अस्पताल भ्रमण, परीक्षण नतिजा र स्वास्थ्य इतिहास हेर्नुहोस्।",
  "Add medication": "औषधि थप्नुहोस्",
  "Add new medication": "नयाँ औषधि थप्नुहोस्",
  "Add today's medication.": "आजको औषधि थप्नुहोस्।",
  "Administrator · Active": "प्रशासक · सक्रिय",
  "Apply points to a customer bill.": "ग्राहकको बिलमा पोइन्ट प्रयोग गर्नुहोस्।",
  "Apply eligible points to a bill": "बिलमा योग्य पोइन्ट प्रयोग गर्नुहोस्",
  "Available balance": "उपलब्ध मौज्दात",
  "Available balance:": "उपलब्ध मौज्दात:",
  "BASIC SCREENING": "सामान्य स्वास्थ्य जाँच",
  Back: "पछाडि",
  "Backend balance will appear here": "ब्यालेन्स यहाँ देखिनेछ",
  "Better care": "राम्रो हेरचाह",
  "Better health": "राम्रो स्वास्थ्य",
  "Bill total (NPR)": "बिल जम्मा (NPR)",
  Billing: "बिलिङ",
  "Blood pressure": "रक्तचाप",
  "Buy Medication": "औषधि खरिद",
  "CUSTOMER LOOKUP": "ग्राहक खोज्नुहोस्",
  "CUSTOMER VISIT": "ग्राहक भ्रमण",
  "Change password": "पासवर्ड परिवर्तन",
  "Choose prescription image": "प्रिस्क्रिप्सनको फोटो छान्नुहोस्",
  "Choose service": "सेवा छान्नुहोस्",
  "Check health and vital measurements":
    "स्वास्थ्य र महत्त्वपूर्ण मापन जाँच्नुहोस्",
  "Complete today's basic screening.":
    "आजको सामान्य स्वास्थ्य जाँच पूरा गर्नुहोस्।",
  "Confirm new password": "नयाँ पासवर्ड पुष्टि गर्नुहोस्",
  "Confirm redemption": "रिडिम पुष्टि गर्नुहोस्",
  "Confirm their phone number.": "उहाँको फोन नम्बर पुष्टि गर्नुहोस्।",
  "Consent ceremony": "सहमति प्रक्रिया",
  "Consent is active. You can add this visit's medication.":
    "सहमति सक्रिय छ। यस भ्रमणको औषधि थप्न सक्नुहुन्छ।",
  "Continue  ›": "जारी राख्नुहोस्  ›",
  "Continue to health snapshot": "स्वास्थ्य विवरणमा जानुहोस्",
  "Create a temporary staff login for someone at this pharmacy.":
    "यस फार्मेसीका कर्मचारीका लागि अस्थायी लगइन बनाउनुहोस्।",
  "Create staff account": "कर्मचारी खाता बनाउनुहोस्",
  "Current medication": "हालको औषधि",
  "Current password": "हालको पासवर्ड",
  "Currently taking": "हाल सेवन गर्दै",
  "Customer identified successfully.": "ग्राहक सफलतापूर्वक पहिचान भयो।",
  "Customer pays": "ग्राहकले तिर्ने रकम",
  "Customer phone number": "ग्राहकको फोन नम्बर",
  "Customer verified": "ग्राहक पुष्टि भयो",
  "Customer view": "ग्राहक विवरण",
  Customers: "ग्राहकहरू",
  "Customers Today": "आजका ग्राहकहरू",
  "DIAGNOSTIC NOTES": "जाँचसम्बन्धी टिप्पणी",
  "Detecting medications from the image…": "फोटोबाट औषधि पहिचान हुँदैछ…",
  "Detecting medications from the recent visit…":
    "हालैको भ्रमणबाट औषधि पहिचान हुँदैछ…",
  "Diagnostic / Clinical Notes": "चिकित्सकीय टिप्पणी",
  Diastolic: "डायस्टोलिक",
  Docs: "कागजात",
  Doctor: "डाक्टर",
  "Doctor name": "डाक्टरको नाम",
  Dose: "खुराक",
  "Enroll New Customer": "नयाँ ग्राहक दर्ता",
  "Enrolled customer found": "दर्ता भएको ग्राहक भेटियो",
  "Enter doctor's observations, symptoms, diagnosis or recommendations...":
    "डाक्टरको अवलोकन, लक्षण, निदान वा सुझाव लेख्नुहोस्...",
  "Enter medication manually": "औषधि आफैँ लेख्नुहोस्",
  "Enter prescribed medicines, dosage, frequency and instructions...":
    "निर्धारित औषधि, खुराक, सेवनको समय र निर्देशन लेख्नुहोस्...",
  "Enter purchase amount": "खरिद रकम लेख्नुहोस्",
  "Everyone added to this pharmacy appears here.":
    "यस फार्मेसीमा थपिएका सबै कर्मचारी यहाँ देखिन्छन्।",
  Explore: "अन्वेषण",
  "Expo Starter": "एक्सपो सुरु गर्ने एप",
  "Find Customer": "ग्राहक खोज्नुहोस्",
  "Find a customer or enroll a new one to record their purchase.":
    "ग्राहक खोज्नुहोस् वा नयाँ दर्ता गरी खरिद रेकर्ड गर्नुहोस्।",
  "Find a returning": "फेरि आउनुभएका",
  "Find customer": "ग्राहक खोज्नुहोस्",
  "Finish without recording": "रेकर्ड नगरी सक्नुहोस्",
  For: "का लागि",
  Form: "फाराम",
  Frequency: "सेवनको समय",
  "Full name": "पूरा नाम",
  "Full Name": "पूरा नाम",
  "Go back": "पछाडि जानुहोस्",
  "Go to home now": "गृहपृष्ठमा जानुहोस्",
  "Good morning,": "शुभ प्रभात,",
  "HEALTH CHECK": "स्वास्थ्य जाँच",
  "HEALTH SNAPSHOT": "स्वास्थ्य विवरण",
  "HOSPITAL & DOCTOR": "अस्पताल र डाक्टर",
  "Health Check": "स्वास्थ्य जाँच",
  "Health Check Complete": "स्वास्थ्य जाँच पूरा भयो",
  "Helps you and your doctor make informed decisions.":
    "तपाईं र तपाईंका डाक्टरलाई जानकारीमा आधारित निर्णय गर्न मद्दत गर्छ।",
  "Keep track of your current and past medicines.":
    "आफ्ना हालका र अघिल्ला औषधिको विवरण राख्नुहोस्।",
  Home: "गृहपृष्ठ",
  Hospital: "अस्पताल",
  "If the customer is not registered yet,":
    "यदि ग्राहक अझै दर्ता हुनुभएको छैन भने,",
  Instructions: "निर्देशनहरू",
  "Loading activity…": "गतिविधि लोड हुँदैछ…",
  "Loading medication history…": "औषधिको इतिहास लोड हुँदैछ…",
  "Loading recent health check…": "हालैको स्वास्थ्य जाँच लोड हुँदैछ…",
  "Loading...": "लोड हुँदैछ...",
  "Log out": "लगआउट",
  "Maya ID:": "माया आईडी:",
  "Maya Health logo": "माया हेल्थ लोगो",
  "Maya Pharmacy": "माया फार्मेसी",
  "Maya Points are calculated automatically at 1% of the eligible bill.":
    "योग्य बिलको 1% का दरले माया पोइन्ट स्वतः गणना हुन्छ।",
  "Maya Points earned": "कमाइएका माया पोइन्ट",
  "MayaHealth Member": "MayaHealth सदस्य",
  "MayaHealth connects your pharmacy with your health records.":
    "MayaHealth ले तपाईंको फार्मेसीलाई स्वास्थ्य अभिलेखसँग जोड्छ।",
  "MayaHealth helps you keep track of your health records and medicine history.":
    "MayaHealth ले तपाईंको स्वास्थ्य अभिलेख र औषधिको इतिहास व्यवस्थित राख्न मद्दत गर्छ।",
  "Medicine name": "औषधिको नाम",
  "Minimum 12 characters": "कम्तीमा 12 अक्षर",
  "New Enrollments": "नयाँ दर्ता",
  "New customer?": "नयाँ ग्राहक?",
  "New enrollments": "नयाँ दर्ताहरू",
  "New password": "नयाँ पासवर्ड",
  "No active medication on file for this customer.":
    "यस ग्राहकका लागि सक्रिय औषधि रेकर्ड छैन।",
  "No customers recorded today.": "आज कुनै ग्राहक रेकर्ड गरिएको छैन।",
  "No enrolled customer found for this number. Enroll them below.":
    "यो नम्बरको दर्ता भएको ग्राहक भेटिएन। तल दर्ता गर्नुहोस्।",
  "No new enrollments today.": "आज नयाँ दर्ता छैन।",
  "No purchases recorded today.": "आज कुनै खरिद रेकर्ड गरिएको छैन।",
  "Not now": "अहिले होइन",
  "OTP VERIFICATION": "ओटीपी पुष्टि",
  "Open profile": "प्रोफाइल खोल्नुहोस्",
  "Original eligible bill": "योग्य बिलको मूल रकम",
  PRESCRIPTION: "प्रिस्क्रिप्सन",
  Password: "पासवर्ड",
  Pharmacist: "फार्मासिस्ट",
  "Pharmacy staff": "फार्मेसी कर्मचारी",
  "Points to redeem": "रिडिम गर्ने पोइन्ट",
  "Prescription / Medication Notes": "प्रिस्क्रिप्सन / औषधिसम्बन्धी टिप्पणी",
  "Prescription analyzed. Medications are ready below.":
    "प्रिस्क्रिप्सन विश्लेषण भयो। औषधि तल तयार छन्।",
  "Prescription image": "प्रिस्क्रिप्सनको फोटो",
  "Profile Information": "प्रोफाइल विवरण",
  "Pulse (bpm)": "नाडी (bpm)",
  "Random blood sugar (mg/dL)": "र्‍यान्डम ब्लड सुगर (mg/dL)",
  "Purchase Complete": "खरिद पूरा भयो",
  "Purchase saved. Confirmation is queued.":
    "खरिद सुरक्षित भयो। पुष्टि प्रक्रियामा छ।",
  Purchases: "खरिदहरू",
  Quantity: "परिमाण",
  "Quick Actions": "छिटो गर्नुपर्ने काम",
  "Record a prescription and purchase":
    "प्रिस्क्रिप्सन र खरिद रेकर्ड गर्नुहोस्",
  "Record purchase": "खरिद रेकर्ड गर्नुहोस्",
  "REDEEM POINTS": "पोइन्ट रिडिम",
  "Ready for the next customer?": "अर्को ग्राहकका लागि तयार हुनुहुन्छ?",
  "Recent visit": "हालैको भ्रमण",
  "Record the customer's measurements before starting the purchase.":
    "खरिद सुरु गर्नुअघि ग्राहकको मापन रेकर्ड गर्नुहोस्।",
  "Redeem Points": "पोइन्ट रिडिम",
  "Review medications": "औषधि जाँच्नुहोस्",
  "Review the screening values with the customer before continuing.":
    "जारी राख्नुअघि स्वास्थ्य जाँचका नतिजा ग्राहकसँग समीक्षा गर्नुहोस्।",
  "SECURE STAFF ACCESS": "सुरक्षित कर्मचारी पहुँच",
  "STAFF PROFILE": "कर्मचारी प्रोफाइल",
  "Search by phone number. If they are already enrolled, record today's medicines without repeating consent.":
    "फोन नम्बरबाट खोज्नुहोस्। दर्ता भइसकेको भए सहमति दोहोर्‍याउनु बिना आजको औषधि रेकर्ड गर्नुहोस्।",
  "Secure Pharmacy Management": "सुरक्षित फार्मेसी व्यवस्थापन",
  "Staff profile": "कर्मचारी प्रोफाइल",
  "Pharmacy staff portal": "फार्मेसी कर्मचारी पोर्टल",
  "Pharmacist Workspace": "फार्मासिस्ट कार्यक्षेत्र",
  "Pharmacist workspace": "फार्मासिस्ट कार्यक्षेत्र",
  Role: "भूमिका",
  Staff: "कर्मचारी",
  "Pharmacy Name": "फार्मेसीको नाम",
  "Pharmacy ID": "फार्मेसी आईडी",
  Status: "स्थिति",
  "Select Hospital": "अस्पताल छान्नुहोस्",
  "Select hospital": "अस्पताल छान्नुहोस्",
  "Serve members faster.": "सदस्यलाई छिटो सेवा दिनुहोस्।",
  "Sign in to look up a customer, enroll a new member, and record today's medication.":
    "ग्राहक खोज्न, नयाँ सदस्य दर्ता गर्न र आजको औषधि रेकर्ड गर्न साइन इन गर्नुहोस्।",
  "Skip & Go Home": "छोडेर गृहपृष्ठमा जानुहोस्",
  "Staff ID": "कर्मचारी आईडी",
  "Staff account created. Temporary password: Maya-Temp-2026. Share it securely with customer.":
    "कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: Maya-Temp-2026। ग्राहकसँग सुरक्षित रूपमा साझा गर्नुहोस्।",
  "Staff member name": "कर्मचारीको नाम",
  "Staff list": "कर्मचारी सूची",
  "Start the consent process": "सहमति प्रक्रिया सुरु गर्नुहोस्",
  "Standard discount": "सामान्य छुट",
  "SpO2 (%)": "SpO2 (%)",
  Systolic: "सिस्टोलिक",
  "TODAY'S ACTIVITY": "आजको गतिविधि",
  "Today’s Activity": "आजको गतिविधि",
  "Today's Activity": "आजको गतिविधि",
  "Today's medications": "आजका औषधिहरू",
  "Today's measurements": "आजका मापनहरू",
  "The health check has been recorded successfully. Would you like to purchase medication too?":
    "स्वास्थ्य जाँच सफलतापूर्वक रेकर्ड भयो। के औषधि पनि खरिद गर्न चाहनुहुन्छ?",
  "The last attempt did not finish. Tap “Try again” to re-scan the same image.":
    "अघिल्लो प्रयास पूरा भएन। त्यही फोटो फेरि स्क्यान गर्न “फेरि प्रयास गर्नुहोस्” थिच्नुहोस्।",
  "The medication purchase has been recorded successfully. Would you also like to have a health check?":
    "औषधि खरिद सफलतापूर्वक रेकर्ड भयो। के स्वास्थ्य जाँच पनि गर्न चाहनुहुन्छ?",
  "These are screening measurements, not a diagnosis.":
    "यी स्वास्थ्य जाँचका मापन हुन्, निदान होइनन्।",
  "Unable to load today's activity.": "आजको गतिविधि लोड गर्न सकिएन।",
  "Upload a prescription to pre-fill the medication details, or enter them manually.":
    "औषधिको विवरण स्वतः भर्न प्रिस्क्रिप्सन अपलोड गर्नुहोस् वा आफैँ लेख्नुहोस्।",
  "Use a clear JPG, PNG, WEBP, or HEIC photo.":
    "स्पष्ट JPG, PNG, WEBP वा HEIC फोटो प्रयोग गर्नुहोस्।",
  "Take with food": "खानासँगै लिनुहोस्",
  Tablet: "ट्याब्लेट",
  "Twice daily": "दिनमा दुई पटक",
  "Use English": "अङ्ग्रेजी प्रयोग गर्नुहोस्",
  "Use Nepali": "नेपाली प्रयोग गर्नुहोस्",
  "Verification code": "पुष्टि कोड",
  "Verify and continue": "पुष्टि गरेर जारी राख्नुहोस्",
  "Verify customer": "ग्राहक पुष्टि गर्नुहोस्",
  "Verify the customer first. 100 points equals NPR 100, with a maximum of 50% of the bill.":
    "पहिले ग्राहक पुष्टि गर्नुहोस्। 100 पोइन्ट बराबर NPR 100 हुन्छ र बिलको बढीमा 50% सम्म रिडिम गर्न सकिन्छ।",
  "We only use this information to help you serve the customer and keep their health records safe.":
    "यो जानकारी ग्राहकलाई सेवा दिन र स्वास्थ्य अभिलेख सुरक्षित राख्न मात्र प्रयोग हुन्छ।",
  "What would you like to do?": "तपाईं के गर्न चाहनुहुन्छ?",
  "Would you like to continue?": "के तपाईं जारी राख्न चाहनुहुन्छ?",
  "Yes, Health Check": "हो, स्वास्थ्य जाँच",
  "Yes, I agree    →": "हो, म सहमत छु    →",
  "Your control": "तपाईंको नियन्त्रण",
  "Your health information,": "तपाईंको स्वास्थ्य जानकारी,",
  "Your medical records": "तपाईंका स्वास्थ्य अभिलेख",
  "Your medications": "तपाईंका औषधिहरू",
  "Your privacy matters": "तपाईंको गोपनीयता महत्त्वपूर्ण छ",
  "Your session expired. Please sign in again.":
    "तपाईंको सत्र सकियो। कृपया फेरि साइन इन गर्नुहोस्।",
  "Weight (kg)": "तौल (kg)",
  "active medications": "सक्रिय औषधिहरू",
  customer: "ग्राहक",
  medication: "औषधि",
  medications: "औषधिहरू",
  points: "पोइन्ट",
  pharmacist: "फार्मासिस्ट",
  "A verified customer is required to save a health screening.":
    "स्वास्थ्य जाँच सुरक्षित गर्न ग्राहक पुष्टि गर्नुपर्छ।",
  "Could not save this screening. Try again.":
    "यो स्वास्थ्य जाँच सुरक्षित गर्न सकिएन। फेरि प्रयास गर्नुहोस्।",
  "Enter a valid customer phone number.": "मान्य ग्राहक फोन नम्बर लेख्नुहोस्।",
  "Customer verification is ready for the existing OTP service.":
    "ग्राहक पुष्टि गर्न ओटीपी सेवा तयार छ।",
  "Enter points in 100-point increments, starting at 100.":
    "100 बाट सुरु गरी 100 को गुणकमा पोइन्ट लेख्नुहोस्।",
  "Redemption can cover up to 50% of the bill.":
    "बिलको बढीमा 50% सम्म रिडिम गर्न सकिन्छ।",
  "Enter the 6-digit code the customer received.":
    "ग्राहकले पाउनुभएको 6 अङ्कको कोड लेख्नुहोस्।",
  "Enter a valid phone number to search.":
    "खोज्नका लागि मान्य फोन नम्बर लेख्नुहोस्।",
  "Could not search right now. Try again.":
    "अहिले खोज्न सकिएन। फेरि प्रयास गर्नुहोस्।",
  "Could not verify this number right now. Try again.":
    "अहिले यो नम्बर पुष्टि गर्न सकिएन। फेरि प्रयास गर्नुहोस्।",
  "Please select a hospital.": "कृपया अस्पताल छान्नुहोस्।",
  "Please enter the doctor's name.": "कृपया डाक्टरको नाम लेख्नुहोस्।",
  "Complete all screening measurements before continuing.":
    "जारी राख्नुअघि स्वास्थ्य जाँचका सबै मापन पूरा गर्नुहोस्।",
  "Staff ID is required": "कर्मचारी आईडी आवश्यक छ।",
  "Password is required": "पासवर्ड आवश्यक छ।",
  "Staff ID or password is incorrect.": "कर्मचारी आईडी वा पासवर्ड मिलेन।",
  "We couldn't sign you in. Please try again.":
    "साइन इन हुन सकेन। कृपया फेरि प्रयास गर्नुहोस्।",
  "Unable to connect. Check your connection and try again.":
    "जडान हुन सकेन। आफ्नो इन्टरनेट जाँचेर फेरि प्रयास गर्नुहोस्।",
  "Current password is required": "हालको पासवर्ड आवश्यक छ।",
  "New password must be at least 12 characters":
    "नयाँ पासवर्ड कम्तीमा 12 अक्षरको हुनुपर्छ।",
  "Passwords do not match": "पासवर्डहरू मेल खाएनन्।",
  "Allow photo access to upload a prescription.":
    "प्रिस्क्रिप्सन अपलोड गर्न फोटो पहुँच अनुमति दिनुहोस्।",
  "A valid existing customer is required to record a purchase.":
    "खरिद रेकर्ड गर्न दर्ता भएको मान्य ग्राहक आवश्यक छ।",
  "Add at least one medication before saving.":
    "सुरक्षित गर्नुअघि कम्तीमा एउटा औषधि थप्नुहोस्।",
  "Enter a valid original eligible bill amount.":
    "योग्य बिलको मान्य मूल रकम लेख्नुहोस्।",
  "Discount must be between zero and the original bill amount.":
    "छुट शून्यदेखि बिलको मूल रकमसम्म हुनुपर्छ।",
  "Each medication must have a valid quantity.":
    "हरेक औषधिको परिमाण मान्य हुनुपर्छ।",
  "A six-digit code has been sent by SMS. Ask the customer to read it":
    "एसएमएसबाट 6 अङ्कको कोड पठाइएको छ। ग्राहकलाई कोड सुनाउन भन्नुहोस्",
  "to you.": "।",
  "customer.": "ग्राहक।",
  "Maya Points are calculated automatically at 1% of the":
    "योग्य बिलको 1% का दरले माया पोइन्ट स्वतः गणना हुन्छ।",
  "eligible bill.": "योग्य बिल।",
  "MayaHealth helps you keep track of your":
    "MayaHealth ले तपाईंको विवरण व्यवस्थित राख्न मद्दत गर्छ:",
  "health records and": "स्वास्थ्य अभिलेख र",
  "medicine history.": "औषधिको इतिहास।",
  "Record the customer's measurements before starting the":
    "खरिद सुरु गर्नुअघि ग्राहकको मापन रेकर्ड गर्नुहोस्",
  "purchase.": "खरिद।",
  "Search by phone number. If they are already":
    "फोन नम्बरबाट खोज्नुहोस्। उहाँ दर्ता भइसक्नुभएको छ भने",
  "enrolled, record today's medicines without": "आजको औषधि रेकर्ड गर्नुहोस्,",
  "repeating consent.": "सहमति दोहोर्‍याउनु पर्दैन।",
  "Sign in to look up a customer, enroll a new member, and record":
    "ग्राहक खोज्न, नयाँ सदस्य दर्ता गर्न र आजको औषधि रेकर्ड गर्न साइन इन गर्नुहोस्।",
  "today's medication.": "आजको औषधि।",
  "Staff account created. Temporary password: Maya-Temp-2026. Share it":
    "कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: Maya-Temp-2026। सुरक्षित रूपमा साझा गर्नुहोस्",
  "securely with": "सँग",
  "The health check has been recorded successfully. Would you":
    "स्वास्थ्य जाँच सफलतापूर्वक रेकर्ड भयो। के तपाईं",
  "like to purchase medication too?": "औषधि पनि खरिद गर्न चाहनुहुन्छ?",
  "The last attempt did not finish. Tap “Try again” to":
    "अघिल्लो प्रयास पूरा भएन। त्यही फोटो फेरि स्क्यान गर्न",
  "re-scan the same image.": "“फेरि प्रयास गर्नुहोस्” थिच्नुहोस्।",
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
  "in one place.": "एउटै ठाउँमा।",
  "you can enroll them in MayaHealth.":
    "उहाँलाई MayaHealth मा दर्ता गर्न सक्नुहुन्छ।",
  "for a healthier tomorrow": "स्वस्थ भोलिका लागि",
  "App language": "एपको भाषा",
  "health records and medicine history.": "स्वास्थ्य अभिलेख र औषधिको इतिहास।",
  "You decide what information to share and who can see it.":
    "के जानकारी साझा गर्ने र कसले हेर्न पाउने भन्ने निर्णय तपाईं गर्नुहुन्छ।",
  "Staff account created. Temporary password: Maya-Temp-2026. Share it securely with":
    "कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: Maya-Temp-2026। सुरक्षित रूपमा साझा गर्नुहोस्:",
  "Reading the recent prescription…": "हालैको प्रिस्क्रिप्सन पढिँदैछ…",
  "No medication was detected in the recent prescription. Add it manually below.":
    "हालैको प्रिस्क्रिप्सनमा औषधि भेटिएन। तल आफैँ थप्नुहोस्।",
  "No medication was detected. Add it manually below.":
    "कुनै औषधि भेटिएन। तल आफैँ थप्नुहोस्।",
  "Added. Review the last detected medication below.":
    "थपियो। तल अन्तिम पहिचान गरिएको औषधि जाँच्नुहोस्।",
  "Image selected. Tap Analyze image to pre-fill the medication fields.":
    "फोटो छानियो। औषधिको विवरण भर्न फोटो विश्लेषण गर्नुहोस्।",
  "Analyzing prescription…": "प्रिस्क्रिप्सन विश्लेषण हुँदैछ…",
  "We could not read the prescription right now. Please wait a moment and try again.":
    "अहिले प्रिस्क्रिप्सन पढ्न सकिएन। केहीबेरपछि फेरि प्रयास गर्नुहोस्।",
  "We could not parse the recent prescription right now. Please wait a moment and try again.":
    "अहिले हालैको प्रिस्क्रिप्सन बुझ्न सकिएन। केहीबेरपछि फेरि प्रयास गर्नुहोस्।",
  "Could not save this purchase right now. Please wait a moment and try again.":
    "अहिले खरिद सुरक्षित गर्न सकिएन। केहीबेरपछि फेरि प्रयास गर्नुहोस्।",
  "Password change failed. Try again.":
    "पासवर्ड परिवर्तन हुन सकेन। फेरि प्रयास गर्नुहोस्।",
  "Redemption is ready to submit when the redemption API is connected.":
    "रिडिम सेवा जडान भएपछि अनुरोध पठाउन तयार हुनेछ।",
  Active: "सक्रिय",
  admin: "प्रशासक",
  "← Back": "← पछाडि",
  "＋ Add new medication ›": "＋ नयाँ औषधि थप्नुहोस् ›",
  "Your care, connected.": "तपाईंको हेरचाह, सँगसँगै।",
  "Your personal health space for staying connected with your care, activities, and Maya.":
    "आफ्नो हेरचाह, गतिविधि र मायासँग जोडिइरहन तपाईंको व्यक्तिगत स्वास्थ्य स्थान।",
  "Maya Health": "माया हेल्थ",
  "Sign in": "साइन इन",
  "Use your phone number and password to continue.":
    "अगाडि बढ्न आफ्नो फोन नम्बर र पासवर्ड प्रयोग गर्नुहोस्।",
  "Phone number": "फोन नम्बर",
  "Password": "पासवर्ड",
  "Enter your password": "आफ्नो पासवर्ड लेख्नुहोस्",
  "Enter a valid 10-digit mobile number.":
    "१० अङ्कको मान्य मोबाइल नम्बर लेख्नुहोस्।",
  "Enter your password.": "आफ्नो पासवर्ड लेख्नुहोस्।",
  "Unable to sign in. Please try again.":
    "साइन इन गर्न सकिएन। फेरि प्रयास गर्नुहोस्।",
  "Your care space": "तपाईंको हेरचाह स्थान",
  "Good morning,": "शुभ प्रभात,",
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
  "We couldn't save your check-in.": "तपाईंको दैनिक जाँच सुरक्षित गर्न सकिएन।",
  "Health records": "स्वास्थ्य रेकर्डहरू",
  Loading: "लोड हुँदैछ",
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
  "What should I know about my medicines?": "मैले आफ्ना औषधिबारे के जान्नुपर्छ?",
  "Help me understand my symptoms": "मेरा लक्षण बुझ्न मद्दत गर्नुहोस्",
  "Maya is ready whenever you are.": "तपाईं तयार हुँदा माया पनि तयार छिन्।",
  "Maya is thinking…": "माया सोच्दैछिन्…",
  "Maya is unavailable right now. Please try again.":
    "अहिले माया उपलब्ध छैनन्। फेरि प्रयास गर्नुहोस्।",
  "Ask Maya anything...": "मायालाई केही पनि सोध्नुहोस्...",
  "Maya provides general health information and is not a substitute for professional medical care.":
    "मायाले सामान्य स्वास्थ्य जानकारी दिन्छिन्, तर व्यावसायिक स्वास्थ्य सेवाको विकल्प होइनन्।",
  "YOUR ACCOUNT": "तपाईंको खाता",
  Profile: "प्रोफाइल",
  Edit: "सम्पादन",
  Save: "सुरक्षित गर्नुहोस्",
  Saving: "सुरक्षित हुँदैछ",
  "Loading…": "लोड हुँदैछ…",
  "Active member": "सक्रिय सदस्य",
  "Edit profile": "प्रोफाइल सम्पादन",
  "Personal information": "व्यक्तिगत जानकारी",
  "Email address": "इमेल ठेगाना",
  "Preferred language": "रुचाइएको भाषा",
  English: "अङ्ग्रेजी",
  "Your information is private.": "तपाईंको जानकारी गोप्य छ।",
  "MayaHealth keeps your health information secure.":
    "MayaHealth ले तपाईंको स्वास्थ्य जानकारी सुरक्षित राख्छ।",
  "Sign out": "साइन आउट",
  "Unable to save": "सुरक्षित गर्न सकिएन",
  "Please try again.": "फेरि प्रयास गर्नुहोस्।",
  "MayaHealth · Version 1.0.0": "MayaHealth · संस्करण १.०.०",
  "App language": "एपको भाषा",
  "Use English": "अङ्ग्रेजी प्रयोग गर्नुहोस्",
  "Use Nepali": "नेपाली प्रयोग गर्नुहोस्",
};

interface LanguageContextValue {
  language: AppLanguage;
  isReady: boolean;
  setLanguage: (language: AppLanguage) => void;
  t: (text: string) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);
const LANGUAGE_KEY = "mayaMobileAppLanguage";

export function translateText(text: string, language: AppLanguage) {
  if (language === "en") return text;
  const normalized = text
    .replace(/&apos;/g, "'")
    .replaceAll("\\n", " ")
    .replace(/\s+/g, " ")
    .trim();
  const leading = text.match(/^\s*/)?.[0] ?? "";
  const trailing = text.match(/\s*$/)?.[0] ?? "";
  const exact = translations[normalized];
  if (exact) return `${leading}${exact}${trailing}`;

  const continuing = normalized.match(
    /^Continuing (.+)\. Add another below if needed\.$/,
  );
  if (continuing) {
    return `${leading}${continuing[1]} जारी राख्नुहोस्। आवश्यक भए तल अर्को थप्नुहोस्।${trailing}`;
  }

  const staffCreated = normalized.match(
    /^Staff account created\. Temporary password: (.+)\. Share it securely with (.+)\.$/,
  );
  if (staffCreated) {
    return `${leading}कर्मचारी खाता बन्यो। अस्थायी पासवर्ड: ${staffCreated[1]}। ${staffCreated[2]} सँग सुरक्षित रूपमा साझा गर्नुहोस्।${trailing}`;
  }

  const existingMember = normalized.match(
    /^(.+) is already an active member on this number\. Use "Add new medication" instead of enrolling again\.$/,
  );
  if (existingMember) {
    return `${leading}${existingMember[1]} यो नम्बरमा पहिले नै सक्रिय सदस्य हुनुहुन्छ। फेरि दर्ता नगरी “नयाँ औषधि थप्नुहोस्” प्रयोग गर्नुहोस्।${trailing}`;
  }

  const prescriptionReview = normalized.match(
    /^(Recent )?prescription analyzed\. Found (\d+) medications?\. Review the fields below and tap "Add medication" for each one\.$/,
  );
  if (prescriptionReview) {
    const prefix = prescriptionReview[1]
      ? "हालैको प्रिस्क्रिप्सन विश्लेषण भयो। "
      : "प्रिस्क्रिप्सन विश्लेषण भयो। ";
    return `${leading}${prefix}${prescriptionReview[2]} औषधि भेटिए। तलका विवरण जाँचेर हरेक औषधिका लागि “औषधि थप्नुहोस्” थिच्नुहोस्।${trailing}`;
  }

  const moreMedication = normalized.match(
    /^Added\. (\d+) more detected medications? to review below\.$/,
  );
  if (moreMedication) {
    return `${leading}थपियो। तल जाँच्न ${moreMedication[1]} औषधि बाँकी छन्।${trailing}`;
  }

  const step = normalized.match(/^Step (\d+) of 4$/);
  if (step) return `${leading}चरण ${step[1]} / 4${trailing}`;

  const count = normalized.match(/^(\d+)( points earned| records)$/);
  if (count) {
    const translatedUnit = translations[count[2]] ?? count[2];
    return `${leading}${count[1]}${translatedUnit}${trailing}`;
  }

  return text;
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<AppLanguage>("en");
  const [isReady, setIsReady] = useState(false);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      try {
        const saved =
          Platform.OS === "web"
            ? typeof window !== "undefined"
              ? window.localStorage.getItem(LANGUAGE_KEY)
              : null
            : await SecureStore.getItemAsync(LANGUAGE_KEY);
        if (mounted && saved === "ne") setLanguageState("ne");
      } catch {
        // Keep English as the safe default if preference storage is unavailable.
      } finally {
        if (mounted) setIsReady(true);
      }
    };
    void load();
    return () => {
      mounted = false;
    };
  }, []);

  const setLanguage = useCallback((next: AppLanguage) => {
    setLanguageState(next);
    try {
      if (Platform.OS === "web") {
        if (typeof window !== "undefined") {
          window.localStorage.setItem(LANGUAGE_KEY, next);
        }
      } else {
        void SecureStore.setItemAsync(LANGUAGE_KEY, next).catch(
          () => undefined,
        );
      }
    } catch {
      // The in-memory selection still applies for this session.
    }
  }, []);

  const t = useCallback(
    (text: string) => translateText(text, language),
    [language],
  );
  const value = useMemo(
    () => ({ language, isReady, setLanguage, t }),
    [language, isReady, setLanguage, t],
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
