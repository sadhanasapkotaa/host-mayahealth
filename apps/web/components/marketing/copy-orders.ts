import type { MarketingPage } from "./copy-types";

export const ordersPages: MarketingPage[] = [
  {
    path: "/upload-prescription",
    label: "Upload your prescription",
    title: "Upload Your Prescription | Maya Pharmacy Kathmandu",
    description: "Send us a clear photo of your prescription. A Maya pharmacist checks it and prepares your medicines for collection at your store.",
    keywords: "upload prescription pharmacy Nepal; prescription medicines Kathmandu",
    heading: "Upload your prescription. We will take it from there.",
    intro: "Save time at the counter. Send us your doctor’s prescription, and a pharmacist will check it and prepare your medicines.",
    cta: { label: "Upload your prescription", href: "#upload" },
    sections: [
      {
        heading: "How it works",
        ordered: true,
        items: [
          "Upload. Take a clear photo of your prescription and send it.",
          "Review. A pharmacist checks it. Sometimes we may ask you a question.",
          "Accepted. If the prescription is in order, we tell you what is available and when it will be ready.",
          "Collect. Visit your chosen store. A pharmacist hands over your medicines, and you pay there.",
        ],
      },
      {
        heading: "Tips for a clear photo",
        items: [
          "Lay the prescription flat in good light.",
          "Include the whole page, with no cut-off edges.",
          "Make sure the doctor’s name, registration number, date, your name and the medicines can be read.",
          "Upload every page.",
        ],
      },
      {
        heading: "What to know",
        text: "Your pharmacist may call you to confirm your details and discuss your medicines before dispensing. Bring your original prescription when you collect and pay at the store. Prescription medicines are not discounted online.",
      },
      {
        heading: "Your privacy",
        text: "Your prescription is seen only by our pharmacy team. We keep it as the law requires.",
        links: [{ label: "Read our privacy notice", href: "/privacy" }],
      },
      {
        heading: "Review time",
        text: "We usually respond within 10 minutes during opening hours.",
      },
    ],
    reviewNotes: [
      "Operations to confirm the WhatsApp number for the secondary ‘Send on WhatsApp’ action.",
      "Counsel and the head pharmacist to confirm original-paper requirements, prescription delivery, the catchment area and handover wording before offering delivery.",
    ],
  },
  {
    path: "/order-on-whatsapp",
    label: "Order on WhatsApp",
    title: "Order on WhatsApp | Maya Pharmacy Kathmandu",
    description: "Message Maya Pharmacy on WhatsApp to order everyday health and wellness products, then collect them from your store.",
    keywords: "order pharmacy WhatsApp Kathmandu; health products WhatsApp order",
    heading: "Order on WhatsApp, the easy way",
    intro: "Need everyday health and wellness items? Send us a message. We will confirm what is available and the price.",
    cta: { label: "Order on WhatsApp", href: "#whatsapp" },
    sections: [
      {
        heading: "How to order",
        ordered: true,
        items: [
          "Once the store number is confirmed, tap “Order on WhatsApp” to open a chat with Maya Pharmacy.",
          "Send your list, or a photo of the items you need.",
          "We reply with availability and price.",
          "Choose your pickup store.",
          "Pay when you collect.",
        ],
      },
      {
        heading: "What you can order",
        text: "Over-the-counter health and wellness products, personal care, baby care, and everyday health items.",
      },
      {
        heading: "Prescription medicines",
        text: "We cannot sell or discount prescription medicines on WhatsApp. To order them, upload your prescription so a pharmacist can check it. We will guide you.",
        links: [{ label: "Upload your prescription", href: "/upload-prescription" }],
      },
      {
        heading: "Message you can copy",
        text: "Hello Maya Pharmacy, I would like to order: __ (item and quantity). My name is __. I will collect from __ (store).",
      },
      {
        heading: "Message you can copy in Romanized Nepali",
        text: "Namaste Maya Pharmacy, ma yo order garna chahanchhu: __ (item, quantity). Mero naam __ ho. Ma __ bata line aaunchhu.",
      },
      { heading: "Hours", text: "We reply as soon as we can during opening hours." },
    ],
    reviewNotes: [
      "Operations to confirm the store WhatsApp number and order desk hours before enabling the chat button.",
      "Confirm prepayment, delivery availability and payment on delivery before including those options.",
    ],
  },
  {
    path: "/track-order",
    label: "Track an order",
    title: "Track Your Order | Maya Pharmacy",
    description: "Check the status of your Maya Pharmacy prescription or order with your order number and phone number.",
    keywords: "track pharmacy order",
    heading: "Where is my order?",
    intro: "Enter your order number and the phone number you used. You will see where your order or prescription is.",
    cta: { label: "Track my order", href: "#tracking" },
    sections: [
      {
        heading: "Statuses you may see",
        items: [
          "Received: we have your order or prescription.",
          "Under review: a pharmacist is checking it.",
          "The pharmacist has a question: we need a little more information.",
          "Accepted: we are preparing your order.",
          "Ready for pickup: it is waiting for you at your store.",
          "Collected: thank you.",
          "Could not accept: we could not accept it. We tell you why and what to do next.",
        ],
      },
      {
        heading: "Need help?",
        text: "If your status has not changed, contact us and a team member will help.",
        links: [{ label: "Contact Maya Pharmacy", href: "/contact" }],
      },
    ],
    reviewNotes: ["Confirm the time before escalation and the phone or WhatsApp number for order help."],
  },
  {
    path: "/faqs",
    label: "FAQs",
    title: "FAQs | Maya Pharmacy Kathmandu",
    description: "Answers about prescriptions, free health checks, Maya ID, Maya Points, prices and privacy at Maya Pharmacy.",
    keywords: "pharmacy FAQ Nepal; prescription upload FAQ",
    heading: "Frequently asked questions",
    intro: "",
    cta: { label: "Ask our pharmacist", href: "/contact" },
    faqs: [
      {
        question: "Is Maya Pharmacy licensed?",
        answer: "Maya Pharmacy operates under the licences required for pharmacies in Nepal. Our pharmacists are registered.",
      },
      {
        question: "Are health checks really free?",
        answer: "Yes. Blood pressure, pulse, oxygen level, weight and blood sugar checks are free, and you do not need to buy anything.",
      },
      {
        question: "Can a health check tell me if I have a condition?",
        answer: "No. A health check is a screening, not a diagnosis. It gives a reading at one moment. Only a doctor can diagnose. Your pharmacist can explain your readings and suggest when to see a doctor.",
      },
      {
        question: "Do I need an appointment for a health check?",
        answer: "You can book a time, or walk in during opening hours. Please bring your Maya ID. If you do not have one, we create it with you at the store. Booking helps us avoid a wait.",
      },
      {
        question: "Can I order prescription medicines online?",
        answer: "You can upload your prescription for a pharmacist to check and collect your medicines at the store. Bring your original prescription and your details. A pharmacist may call you to confirm before dispensing. Controlled medicines need additional formalities, and we will tell you what is required.",
      },
      {
        question: "How long does a prescription review take?",
        answer: "Usually within 10 minutes during opening hours. If a pharmacist has a question, we will message you.",
      },
      {
        question: "What if my prescription cannot be accepted?",
        answer: "We will tell you why in simple words, and what you can do next, for example upload a clearer photo or ask your doctor for a new prescription.",
      },
      {
        question: "Do I need a Maya ID to shop?",
        answer: "Not to buy. Maya ID is optional for shopping, so you can buy from Maya Pharmacy without one. It is needed for our free health checks and to earn Maya Points.",
      },
      {
        question: "How does Maya Points work?",
        answer: "You need a Maya ID to earn points. With one, you earn points on eligible purchases and can use them on future purchases. See the Maya Points page for the rules.",
      },
      {
        question: "Is my information safe and private?",
        answer: "We collect only what we need, keep it secure, and use it only as you have agreed. We do not sell your information. See our privacy notice and consent and data page.",
      },
      {
        question: "Do you deliver?",
        answer: "Please collect your medicines from your store. We will share delivery availability and coverage when confirmed.",
      },
      {
        question: "Can I return a medicine?",
        answer: "Please speak with your pharmacist about the medicine you would like to return. Our returns policy will be available here once confirmed.",
      },
    ],
    sections: [{
      heading: "Read more",
      links: [
        { label: "Maya Points", href: "/maya-points" },
        { label: "Privacy notice", href: "/privacy" },
        { label: "Consent and data", href: "/consent-and-data" },
      ],
    }],
    reviewNotes: [
      "Counsel and the head pharmacist to approve licensing, prescription validity, original-paper and controlled-medicine wording.",
      "Operations and counsel to approve FAQ 11 delivery coverage, cost, handover and payment, and FAQ 12 returns policy.",
    ],
  },
  {
    path: "/help",
    label: "Help and guides",
    title: "Help and Guides | Maya Pharmacy",
    description: "Simple step-by-step guides: how to upload a prescription, order on WhatsApp, set refill reminders, book a health check and more.",
    keywords: "how to upload prescription; how to set refill reminder",
    heading: "Help and guides",
    intro: "Step-by-step help for the things you do most. Still stuck? Contact us and a team member will help.",
    cta: { label: "Contact us", href: "/contact" },
    sections: [
      {
        heading: "How to upload a prescription",
        ordered: true,
        items: [
          "Open the Upload prescription page.",
          "Take or choose a clear photo of every page.",
          "Check that the doctor’s name, date and medicines can be read.",
          "Enter your name, phone number and preferred store.",
          "Tap Send. A pharmacist will check your prescription and get in touch.",
        ],
        links: [{ label: "Upload your prescription", href: "/upload-prescription" }],
      },
      {
        heading: "How to order on WhatsApp",
        ordered: true,
        items: [
          "Tap Order on WhatsApp.",
          "Send your list or a photo.",
          "Wait for our reply with availability and price.",
          "Confirm and choose your pickup store.",
          "Pay when you collect.",
        ],
        links: [{ label: "Order on WhatsApp", href: "/order-on-whatsapp" }],
      },
      {
        heading: "How to set a refill reminder",
        ordered: true,
        items: [
          "Sign in with your Maya ID.",
          "Open Refill reminders and tap Add.",
          "Choose the medicine and how long your supply lasts, based on your prescription.",
          "Choose WhatsApp or SMS.",
          "Save. You can pause or delete a reminder at any time.",
        ],
        links: [{ label: "Refill reminders", href: "/refill-reminders" }],
      },
      {
        heading: "How to book a health check",
        ordered: true,
        items: [
          "Open Book a health check.",
          "Choose a store, date and time.",
          "Choose the checks you want.",
          "Enter your name and phone number, then confirm.",
        ],
        links: [{ label: "Book a health check", href: "/book-a-health-check" }],
      },
      {
        heading: "How to add a family member",
        ordered: true,
        items: [
          "Sign in and open Family profile.",
          "Tap Add a family member and enter their name and relationship.",
          "For an adult, ask them to agree when we send them a message.",
          "Choose what the profile can see. You can change this later.",
        ],
        links: [{ label: "Maya ID and family profile", href: "/maya-id" }],
      },
      {
        heading: "How to manage my consent",
        ordered: true,
        items: [
          "Sign in and open Consent and data.",
          "Switch each permission on or off.",
          "To see, correct or delete your information, choose the option or contact us.",
        ],
        links: [{ label: "Consent and data", href: "/consent-and-data" }],
      },
      {
        heading: "How to use Maya Points",
        ordered: true,
        items: [
          "Join with your Maya ID.",
          "Give your phone number at the counter when you buy.",
          "See your points on your bill.",
          "Tell us you want to use points before you pay.",
        ],
        links: [{ label: "Maya Points", href: "/maya-points" }],
      },
    ],
    reviewNotes: ["Confirm the channel for prescription updates before promising WhatsApp or SMS."],
  },
  {
    path: "/contact",
    label: "Contact us",
    title: "Contact Maya Pharmacy | Maitidevi and Kamal Pokhari",
    description: "Call, message or visit Maya Pharmacy in Maitidevi or Kamal Pokhari. Find our phone, WhatsApp, email and opening hours.",
    keywords: "contact Maya Pharmacy; pharmacy Maitidevi; pharmacy Kamal Pokhari",
    heading: "We are happy to help",
    intro: "Ask a question, share feedback or tell us how we can help.",
    cta: { label: "Send us a message", href: "#contact" },
    sections: [
      {
        heading: "Our stores",
        links: [
          { label: "Maitidevi, Kathmandu", href: "/stores/maitidevi" },
          { label: "Kamal Pokhari, Kathmandu", href: "/stores/kamal-pokhari" },
        ],
      },
      {
        heading: "About your message",
        text: "Please do not share medical details or prescription photos in this form. Use the prescription upload page instead.",
        links: [{ label: "Upload your prescription", href: "/upload-prescription" }],
      },
      {
        heading: "Emergency",
        text: "In a medical emergency, call an ambulance or go to the nearest hospital. We cannot respond to emergencies by message.",
        safety: true,
      },
    ],
    reviewNotes: ["Operations to confirm phone, WhatsApp, email, hours, both store addresses and the proposed reply time of one working day."],
  },
];
