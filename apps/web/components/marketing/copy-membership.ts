import type { MarketingPage } from "./copy-types";

export const membershipPages: MarketingPage[] = [
  {
    path: "/maya-id",
    label: "Maya ID and family profile",
    title: "Maya ID and Family Profile | Maya Pharmacy",
    description: "Maya ID helps us remember you and your family, only with your permission. Keep purchases and prescriptions in one place, and stay in control.",
    keywords: "family health profile Nepal; Maya ID",
    heading: "Maya ID: one simple way for us to remember you",
    intro: "With a Maya ID, our pharmacists can see what you choose to share, so you do not have to explain your medicines every time.",
    cta: { label: "Create your Maya ID", href: "/login?mode=register" },
    sections: [
      {
        heading: "What you get",
        items: [
          "One place for your purchases and prescriptions, if you agree",
          "Maya Points on eligible purchases",
          "Refill reminders, if you ask for them",
          "Your free health check readings, saved only if you agree",
        ],
      },
      {
        heading: "Family profile",
        text: "Add your parents, partner or children to your family profile. Each person’s information is kept separate. You choose what each family member’s profile can see. An adult family member must agree before we add their information.",
      },
      {
        heading: "You are in control",
        items: [
          "Joining is optional for shopping. You can buy from Maya Pharmacy without a Maya ID. A Maya ID is needed for the free health checks and to earn Maya Points.",
          "You can see, correct or delete your information.",
          "You can switch off any permission at any time.",
          "We do not sell your information.",
        ],
      },
      {
        heading: "How to join",
        ordered: true,
        items: [
          "Tap “Create your Maya ID”.",
          "Enter your phone number and the code we send.",
          "Choose what you are happy for us to remember.",
          "Add family members if you wish.",
        ],
      },
      {
        heading: "Join at your store",
        text: "Visit our store and our team will assist you. We will set up your Maya ID at the counter, with your consent.",
        links: [{ label: "Find your store", href: "/stores" }],
      },
      {
        heading: "Read more",
        links: [
          { label: "Consent and data", href: "/consent-and-data" },
          { label: "Privacy notice", href: "/privacy" },
        ],
      },
    ],
  },
  {
    path: "/refill-reminders",
    label: "Refill reminders",
    title: "Medicine Refill Reminders | Maya Pharmacy",
    description: "Never run out of your regular medicines. Set a free refill reminder with Maya Pharmacy by WhatsApp or SMS.",
    keywords: "medicine refill reminder; prescription refill Nepal",
    heading: "A gentle reminder before your medicines run out",
    intro: "If you take regular medicines as prescribed by your doctor, we can remind you when it is nearly time to refill. It is free, and entirely optional.",
    cta: { label: "Set a refill reminder", href: "#reminder" },
    sections: [
      {
        heading: "How it works",
        ordered: true,
        items: [
          "Choose the medicine you want a reminder for.",
          "Tell us how long your supply lasts, based on your prescription.",
          "Choose WhatsApp or SMS.",
          "We remind you a few days before. Reply to upload your prescription or visit your store.",
        ],
      },
      {
        heading: "Good to know",
        items: [
          "A reminder is not medical advice. We never change your dose.",
          "Please do not start, stop or change a medicine without speaking to your doctor.",
          "Refills of prescription medicines need a valid prescription. A pharmacist checks it each time.",
          "You can pause or stop reminders at any time.",
        ],
      },
      {
        heading: "Your privacy",
        text: "We use your phone number only to send the reminders you ask for.",
      },
    ],
  },
  {
    path: "/about",
    label: "About Maya Pharmacy",
    title: "About Maya Pharmacy | A Pharmacy That Remembers You",
    description: "Maya Pharmacy is a neighbourhood pharmacy in Kathmandu built on trust, privacy and care. Meet our pharmacists and learn what we stand for.",
    keywords: "about Maya Pharmacy; neighbourhood pharmacy Nepal",
    heading: "A pharmacy that remembers you",
    intro: "For most families, the pharmacy is the place they visit most often for their health. It is close to home and people trust it. Yet it rarely remembers who you are, what your family takes, or what happened last time. We started Maya Pharmacy to change that, with care, honesty and respect for your privacy.",
    cta: { label: "Find your store", href: "/stores" },
    sections: [
      {
        heading: "What we believe",
        items: [
          "Trust: licensed pharmacists, genuine medicines, honest advice.",
          "Privacy: your information, your consent.",
          "Continuity: one place that remembers you and your family, if you wish.",
          "Access: reliable care close to home.",
        ],
      },
      {
        heading: "Who we are",
        text: "Maya Pharmacy is operated by Maya Pharmacy Pvt. Ltd. and is the first step in Maya Healthcare’s vision of a trusted, connected health network in Nepal. Our pharmacists are registered and follow the rules that govern pharmacies in Nepal.",
      },
      { heading: "Come in and say hello", text: "We would like to know you." },
    ],
  },
  {
    path: "/careers",
    label: "Careers",
    title: "Careers at Maya Pharmacy | Jobs in Kathmandu",
    description: "Join Maya Pharmacy in Kathmandu as a pharmacist, store, operations, digital or support team member. Build a pharmacy that remembers people.",
    keywords: "careers Kathmandu; pharmacy jobs Nepal; pharmacist jobs Kathmandu; healthcare jobs Nepal",
    heading: "Build a pharmacy that remembers people",
    intro: "We are looking for people who like to listen, explain and take care, in the pharmacy and behind the scenes. Join us at the start and help set the standard for how a neighbourhood pharmacy should feel.",
    cta: { label: "Apply now", href: "#apply" },
    sections: [
      {
        heading: "Pharmacy roles",
        items: ["Pharmacist (registered)", "Pharmacy assistant", "Health check attendant"],
      },
      {
        heading: "Across the business",
        items: [
          "Store and cashier associates: customer service, billing and counter support",
          "Delivery riders and dispatch coordinators",
          "Inventory, purchasing and warehouse assistants",
          "Customer support and WhatsApp order desk",
          "Digital, marketing and content roles",
          "Finance, accounts and operations support",
          "Management and leadership roles, including a General Manager",
        ],
      },
      {
        heading: "Don’t see your role?",
        text: "Send us your CV and tell us how you would help.",
      },
      {
        heading: "What we offer",
        items: [
          "A fair package and a respectful workplace",
          "Training and clear standards",
          "A chance to grow as we open more stores",
          "Work that matters to families in your neighbourhood",
        ],
      },
      {
        heading: "What we look for",
        items: [
          "Valid registration where the role needs it, for example for pharmacist roles",
          "Care for patients and strong communication in Nepali and English",
          "Respect for privacy, safety and the rules",
          "Willingness to learn and work as a team",
        ],
      },
      {
        heading: "How to apply",
        text: "Prepare your CV and a short note with the role in the subject line. Shortlisted candidates will be contacted. Please do not send documents such as citizenship certificates at this stage.",
      },
      { heading: "Equal opportunity", text: "Maya Pharmacy welcomes applications from people of all backgrounds." },
    ],
    reviewNotes: ["Confirm the recruitment email address, current openings, locations and closing dates."],
  },
  {
    path: "/privacy",
    label: "Privacy notice",
    title: "Privacy Notice | Maya Pharmacy",
    description: "How Maya Pharmacy collects, uses and protects your personal information, and the choices you have. In plain language.",
    keywords: "Maya Pharmacy privacy notice",
    heading: "Your privacy matters to us",
    intro: "Maya Pharmacy Pvt. Ltd. runs Maya Pharmacy. We decide how your information is used.",
    cta: { label: "Manage my consent", href: "/consent-and-data#consent" },
    sections: [
      {
        heading: "What we collect",
        items: [
          "Contact details, including your name, phone number and email.",
          "Prescription and purchase information, when you upload a prescription or buy from us.",
          "Health check readings, if you have a check.",
          "Maya ID and family profile information, if you join.",
          "Technical information about how you use our website.",
        ],
      },
      {
        heading: "Why we use it",
        items: [
          "To check prescriptions, dispense medicines and serve you safely.",
          "To meet legal and licensing duties, including pharmacy records.",
          "To run Maya ID, Maya Points and reminders, only if you join and agree.",
          "To improve our services and keep our systems safe.",
        ],
      },
      {
        heading: "Who we share it with",
        text: "We do not sell your information. We share it only with our staff who need it, service providers who work for us under strict terms, and authorities when the law requires. We share health check or purchase information with Maya ID only if you agree.",
      },
      {
        heading: "How long we keep it",
        text: "We keep information only as long as needed or as the law requires.",
      },
      {
        heading: "Your choices and rights",
        text: "You can ask to see, correct or delete your information, withdraw your consent, or stop reminders at any time, unless the law requires us to keep a record.",
        links: [{ label: "Contact Maya Pharmacy", href: "/contact" }],
      },
      {
        heading: "Security",
        text: "We protect your information with access controls, encryption and staff training. No system is perfect. If something goes wrong that affects you, we will tell you as the law requires.",
      },
      { heading: "Children", text: "Information about a child is added only by a parent or guardian." },
      {
        heading: "Changes and contact",
        text: "We will update this notice when needed and show the date of the last update.",
        links: [{ label: "Ask about this notice", href: "/contact" }],
      },
    ],
    reviewNotes: [
      "Hold publication until counsel has reviewed the notice against Nepal’s Privacy Act, 2075 (2018), and applicable pharmacy rules.",
      "Confirm the privacy email, retention periods for pharmacy records and other information, data hosting, response period and last update date.",
    ],
  },
  {
    path: "/terms",
    label: "Terms of use",
    title: "Terms of Use | Maya Pharmacy",
    description: "The terms for using the Maya Pharmacy website and services, including prescriptions, orders, Maya ID and Maya Points.",
    keywords: "Maya Pharmacy terms of use",
    heading: "Terms of use",
    intro: "By using this website and our services, you agree to these terms. If you do not agree, please do not use them. Maya Pharmacy Pvt. Ltd. runs this website.",
    cta: { label: "Contact us", href: "/contact" },
    sections: [
      {
        heading: "Health information",
        text: "Information on this website is for general information. It is not medical advice, diagnosis or treatment. Always speak to your doctor or pharmacist about your own health.",
      },
      {
        heading: "Prescriptions and orders",
        items: [
          "Prescription medicines are supplied only against a valid prescription, checked by a pharmacist. We do not sell or discount prescription medicines online.",
          "We may decline a prescription or order if we cannot confirm it is safe or valid, and we will tell you why.",
          "Prices are in Nepali Rupees and include applicable VAT. We never charge above the maximum retail price.",
          "Availability and prices may change. We confirm them before you pay.",
        ],
      },
      {
        heading: "Maya ID and Maya Points",
        text: "Maya ID and Maya Points are optional for shopping. A Maya ID is needed for free health checks and to earn points. Rules for earning and using points are on the Maya Points page. We may update the rules with notice. You can leave at any time.",
        links: [{ label: "Maya Points", href: "/maya-points" }],
      },
      {
        heading: "Your responsibilities",
        text: "Give accurate information. Upload only prescriptions that are yours or that you are allowed to use. Do not misuse the website or try to get medicines in ways the law does not allow.",
      },
      {
        heading: "Contact",
        links: [{ label: "Ask about these terms", href: "/contact" }],
      },
    ],
    reviewNotes: [
      "Hold publication until counsel has reviewed consumer protection, e-commerce and pharmacy rules.",
      "Counsel to complete limitations of liability, returns and refunds, intellectual property, changes, governing law and disputes. Confirm Nepal law applies.",
      "Confirm the contact email and last update date.",
    ],
  },
  {
    path: "/consent-and-data",
    label: "Consent and data",
    title: "Consent and Data | Maya Pharmacy",
    description: "You decide what Maya Pharmacy remembers. See what we ask your permission for, why, and how to change your choices at any time.",
    keywords: "consent health data Nepal; Maya ID consent",
    heading: "You decide what we remember",
    intro: "Maya Pharmacy works on consent. We ask first, we explain why, and you can say no or change your mind later. You can still buy from us if you say no.",
    cta: { label: "Manage my consent", href: "#consent" },
    sections: [
      {
        heading: "What we ask your permission for",
        items: [
          "Save my purchases and prescriptions to my Maya ID so a pharmacist can see my history and serve me safely.",
          "Save my health check readings so I can compare them over time.",
          "Send me refill reminders so I do not run out of my regular medicines.",
          "Add family members so I can manage their profiles, with their agreement.",
          "Use Maya Points so I can earn and use points.",
        ],
      },
      {
        heading: "What we always do, even without consent",
        text: "We check prescriptions and keep the records that pharmacy law requires. We keep your information secure.",
      },
      {
        heading: "Your controls",
        items: [
          "Switch each permission on or off in your Maya ID settings.",
          "View, correct or download your information.",
          "Ask us to delete your information. We may need to keep some records by law.",
          "You can also contact us and we will help.",
        ],
        links: [{ label: "Contact us", href: "/contact" }],
      },
      {
        heading: "Guest purchases",
        text: "You can buy as a guest. We will not create a profile for you.",
        links: [{ label: "Read our privacy notice", href: "/privacy" }],
      },
    ],
    reviewNotes: ["Counsel to sign off on the consent wording and contact email before publication."],
  },
  {
    path: "/pricing-promise",
    label: "Our pricing promise",
    title: "Our Pricing Promise | Maya Pharmacy",
    description: "Fair, clear prices at Maya Pharmacy. We never charge above the maximum retail price, and we explain your options.",
    keywords: "fair pharmacy prices Kathmandu; medicine prices Nepal",
    heading: "Fair prices, clearly shown",
    intro: "You should never have to wonder whether you are paying a fair price. Here is what we promise.",
    cta: { label: "Visit your nearest store", href: "/stores" },
    sections: [
      {
        heading: "Our promises",
        items: [
          "We never charge above the maximum retail price (MRP).",
          "Prices are clearly shown, and your bill shows what you pay, including VAT.",
          "No hidden charges. If there is a charge, we tell you before you pay.",
          "We tell you about suitable options, such as an equivalent generic medicine or a more affordable pack size, and the price difference. A pharmacist explains. You choose.",
          "We treat prescription medicines with care. We do not sell or discount prescription medicines online.",
        ],
      },
      {
        heading: "Maya private label",
        text: "Maya-brand products are designed to give good value. Your pharmacist will always tell you the price difference and the choice stays with you.",
      },
      {
        heading: "Something looks wrong?",
        text: "Tell us and we will look into it.",
        links: [{ label: "Contact us", href: "/contact" }],
      },
    ],
    reviewNotes: ["Confirm the contact email or phone number. Counsel to review before publication. Private-label quality and sourcing statements are deferred."],
  },
  {
    path: "/maya-points",
    label: "Maya Points",
    title: "Maya Points | Rewards at Maya Pharmacy",
    description: "Earn Maya Points on eligible purchases and use them on future visits. Optional, open and easy to understand.",
    keywords: "pharmacy loyalty points Nepal; Maya Points",
    heading: "Maya Points: a thank-you for coming back",
    intro: "Maya Points is our way of saying thank you. It is optional, you need a Maya ID to earn points, and the rules are open, so you can always see how it works.",
    cta: { label: "Create your Maya ID to start earning", href: "/login?mode=register" },
    sections: [
      {
        heading: "How it works",
        ordered: true,
        items: [
          "Join with your Maya ID.",
          "Earn 1 point for every NPR 100 of the net bill value of eligible products.",
          "See your balance on your bill and in your account.",
          "Use points on future eligible purchases.",
        ],
      },
      {
        heading: "What counts",
        text: "Some products, including prescription medicines, may not earn or use points, as the rules that apply to pharmacies require. We will say so clearly at the counter.",
      },
      {
        heading: "Your choice",
        items: [
          "Joining is optional.",
          "You can leave at any time.",
          "We tell you before we change the rules.",
        ],
      },
      {
        heading: "Fair play",
        text: "Points cannot be bought or sold. We may cancel points obtained by misuse.",
      },
    ],
    reviewNotes: [
      "Finance, counsel and the pharmacist-in-charge to confirm eligible products, whether prescription medicines may earn or use points, redemption value and expiry before publication.",
    ],
  },
];
