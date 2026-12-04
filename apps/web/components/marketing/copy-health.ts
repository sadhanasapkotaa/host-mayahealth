import type { MarketingPage } from "./copy-types";

const overviewPath = "/free-health-checks";
const bookingPath = "/book-a-health-check";
const bookCheck = { label: "Book my free check", href: bookingPath };
const screening = {
  heading: "Important",
  text: "This is a screening, not a diagnosis. Only a doctor can diagnose a condition. Your pharmacist will explain your reading in simple words and, if it seems sensible, suggest that you speak to a doctor.",
};
const backToChecks = {
  heading: "Other free checks",
  links: [{ label: "See all free health checks", href: overviewPath }],
};

const individualChecks: MarketingPage[] = [
  {
    path: overviewPath + "/blood-pressure-check",
    label: "Blood pressure",
    title: "Free Blood Pressure Check in Kathmandu | Maya Pharmacy",
    description: "Get a free blood pressure check at Maya Pharmacy, Kathmandu. A pharmacist explains your reading. A screening, not a diagnosis.",
    keywords: "blood pressure check Kathmandu; free BP check pharmacy",
    heading: "Free blood pressure check",
    intro: "Blood pressure is the force of blood against the walls of your blood vessels. Checking it from time to time helps you keep track of your health. Our check is free and takes a few minutes.",
    cta: bookCheck,
    sections: [
      {
        heading: "What we measure",
        text: "We use a validated automatic upper-arm monitor to measure two numbers: the upper (systolic) and lower (diastolic) pressure, in mmHg.",
      },
      {
        heading: "How to get a good reading",
        items: [
          "Sit quietly for about 5 minutes before the check.",
          "Rest your arm at heart level, feet flat on the floor.",
          "Try not to talk during the reading.",
          "Tell us if you have just exercised, had caffeine or smoked.",
        ],
      },
      {
        heading: "What happens next",
        text: "Your pharmacist explains your numbers in general terms and answers your questions. One reading at one time does not tell the whole story. With your permission, we save your reading to your Maya ID so you can see changes over time.",
      },
      screening,
      {
        heading: "Safety note",
        text: "If you have chest pain, severe headache, sudden weakness, difficulty speaking or breathing, call an ambulance or go to hospital emergency now.",
        safety: true,
      },
      backToChecks,
    ],
    faqs: [
      { question: "How often should I check my blood pressure?", answer: "Your doctor or pharmacist can advise what is right for you." },
      { question: "Do I need to book?", answer: "You can book or walk in. Booking helps us avoid a wait." },
    ],
  },
  {
    path: overviewPath + "/pulse-check",
    label: "Pulse",
    title: "Free Pulse Check in Kathmandu | Maya Pharmacy",
    description: "Free pulse (heart rate) check at Maya Pharmacy, Kathmandu, with a pharmacist to explain. A screening, not a diagnosis.",
    keywords: "pulse check Kathmandu; heart rate check pharmacy",
    heading: "Free pulse check",
    intro: "Your pulse is the number of times your heart beats in a minute. A quick check gives you a picture of your pulse at this moment. It is free and takes about a minute.",
    cta: bookCheck,
    sections: [
      {
        heading: "What we measure",
        text: "We measure the number of beats per minute, using a monitor or by taking your pulse, and note whether it feels regular.",
      },
      {
        heading: "How to get a good reading",
        items: [
          "Sit quietly for a few minutes before the check.",
          "Tell us if you have just walked fast, exercised, or had tea, coffee or medicines that may affect your pulse.",
        ],
      },
      {
        heading: "What happens next",
        text: "Your pharmacist tells you what we found in general terms and answers your questions. Pulse changes during the day, so one reading is only a snapshot.",
      },
      screening,
      {
        heading: "Safety note",
        text: "If you have chest pain, fainting, severe dizziness or severe breathlessness, call an ambulance or go to a hospital emergency now.",
        safety: true,
      },
      backToChecks,
    ],
    faqs: [
      { question: "Can a pulse check find a heart problem?", answer: "No. A pulse check is a screening. Only a doctor can diagnose a heart condition." },
      { question: "Is it free?", answer: "Yes, and you do not need to buy anything." },
    ],
  },
  {
    path: overviewPath + "/oxygen-level-check",
    label: "Oxygen level",
    title: "Free Oxygen Level Check | Maya Pharmacy Kathmandu",
    description: "Free oxygen level (SpO2) check with a fingertip pulse oximeter at Maya Pharmacy, Kathmandu. A screening, not a diagnosis.",
    keywords: "oxygen level check Kathmandu; pulse oximeter SpO2 check pharmacy",
    heading: "Free oxygen level check",
    intro: "Oxygen level shows how much oxygen your blood is carrying. We check it with a small clip on your fingertip. It is painless, free and takes about a minute.",
    cta: bookCheck,
    sections: [
      {
        heading: "What we measure",
        text: "A pulse oximeter shows your oxygen saturation (SpO2) as a percentage, and your pulse.",
      },
      {
        heading: "How to get a good reading",
        items: [
          "Rest for a few minutes first and keep your hand still and warm.",
          "Remove nail polish or artificial nails from the finger if possible.",
          "Cold hands, movement and dark nail polish can affect the reading. Tell us if any applies.",
        ],
      },
      {
        heading: "What happens next",
        text: "Your pharmacist explains the reading in general terms. A single reading at one moment cannot show how you are overall.",
      },
      screening,
      {
        heading: "Safety note",
        text: "If you are struggling to breathe, have blue lips, chest pain or confusion, do not wait. Call an ambulance or go to a hospital emergency now.",
        safety: true,
      },
      backToChecks,
    ],
    faqs: [
      { question: "Does the clip hurt?", answer: "No. It is a gentle clip and does not draw blood." },
      { question: "Can this check diagnose a lung problem?", answer: "No. It is a screening. Only a doctor can diagnose." },
    ],
  },
  {
    path: overviewPath + "/weight-and-bmi-check",
    label: "Weight and BMI",
    title: "Free Weight & BMI Check in Kathmandu | Maya Pharmacy",
    description: "Free weight and body mass index (BMI) check at Maya Pharmacy, Kathmandu. A pharmacist explains. A screening, not a diagnosis.",
    keywords: "weight check pharmacy Kathmandu; BMI check",
    heading: "Free weight and BMI check",
    intro: "Knowing your weight is a simple way to keep track of your health over time. We measure your weight and height and work out your body mass index (BMI). It is free and takes a few minutes.",
    cta: bookCheck,
    sections: [
      {
        heading: "What we measure",
        text: "Weight on a digital scale and height on a height meter. BMI is calculated from weight and height.",
      },
      {
        heading: "How to get a good reading",
        items: [
          "Take off heavy shoes and bulky outer clothing.",
          "Empty your pockets.",
          "Stand straight and still during the measurement.",
        ],
      },
      {
        heading: "What happens next",
        text: "Your pharmacist explains what the numbers mean in general. BMI is a general guide and does not show how healthy you are on its own, because it does not measure things like muscle or where fat is carried. With your permission, we save your readings to your Maya ID so you can see changes over time.",
      },
      screening,
      backToChecks,
    ],
    faqs: [
      { question: "Will you tell me to lose or gain weight?", answer: "No. We do not give treatment or diet plans. Your pharmacist can explain your readings and suggest speaking to a doctor if it seems sensible." },
      { question: "Is my weight kept private?", answer: "Yes. We save it to your Maya ID only if you agree, and we do not share it without your agreement." },
    ],
  },
  {
    path: overviewPath + "/blood-sugar-check",
    label: "Blood sugar",
    title: "Free Blood Sugar Check in Kathmandu | Maya Pharmacy",
    description: "Free finger-prick blood sugar (glucose) check at Maya Pharmacy, Kathmandu. A pharmacist explains. A screening, not a diagnosis.",
    keywords: "blood sugar check Kathmandu; glucose test pharmacy",
    heading: "Free blood sugar check",
    intro: "A blood sugar check shows the amount of sugar (glucose) in your blood at one moment. We use a quick finger-prick test. It is free and takes a few minutes.",
    cta: bookCheck,
    sections: [
      {
        heading: "What we do",
        text: "A trained team member cleans your fingertip, uses a new single-use lancet to take a tiny drop of blood, and reads it on a glucose meter. Lancets and strips are used once and disposed of safely.",
      },
      {
        heading: "How to prepare",
        items: [
          "If your doctor has asked you to fast before a test, please follow your doctor's advice.",
          "Tell us when you last ate or drank, and any medicines you take for blood sugar.",
          "Wash and dry your hands before the test.",
        ],
      },
      {
        heading: "What happens next",
        text: "Your pharmacist explains your reading in general terms, including that it depends on when you last ate. One reading cannot show how your blood sugar is over time.",
      },
      {
        heading: "Important",
        text: "This is a screening, not a diagnosis. This check cannot tell you whether you have diabetes. Only a doctor can diagnose diabetes, usually with specific tests. If you take medicines for blood sugar, please do not change them because of this reading. Speak to your doctor.",
      },
      {
        heading: "Safety note",
        text: "If you feel very weak, confused, sweaty and shaky, very thirsty, or you are vomiting, please get medical help right away. Call an ambulance or go to the hospital in an emergency.",
        safety: true,
      },
      backToChecks,
    ],
    faqs: [
      { question: "Does the finger-prick hurt?", answer: "Most people feel a quick, small prick." },
      { question: "Do I need to fast?", answer: "Not for this check unless your doctor has asked you to. Tell us when you last ate." },
    ],
  },
];

export const healthPages: MarketingPage[] = [
  {
    path: overviewPath,
    label: "Free health checks",
    title: "Free Health Checks in Kathmandu | Maya Pharmacy",
    description: "Free blood pressure, pulse, oxygen level, weight and blood sugar checks at Maya Pharmacy, with a pharmacist to explain your readings.",
    keywords: "free health check Kathmandu; blood pressure check pharmacy",
    heading: "Free health checks, with a pharmacist beside you",
    intro: "A quick check can help you keep track of your health. Come in for a free check at Maya Pharmacy. You do not need to buy anything.",
    cta: { label: "Book a health check", href: bookingPath },
    sections: [
      {
        heading: "What we check",
        links: individualChecks.map(({ label, path }) => ({ label, href: path })),
      },
      {
        heading: "A check is not a diagnosis",
        text: "These are screening checks. They give you a reading at one moment in time. They cannot tell you whether you have a health condition. Only a doctor can diagnose. Your pharmacist will explain your readings in simple words and, if it seems sensible, suggest that you speak to a doctor.",
      },
      {
        heading: "How it works",
        ordered: true,
        items: [
          "Book a time, or walk in during opening hours. A Maya ID is needed for the free checks. If you do not have one, we create it with you at the store in a few minutes.",
          "A trained team member takes your readings.",
          "A pharmacist explains what they mean in general and answers your questions.",
          "With your permission, we save your readings to your Maya ID so you can compare them over time.",
        ],
      },
      {
        heading: "Safety note",
        text: "If you feel very unwell, have chest pain, severe breathlessness or fainting, please do not wait for a check. Call an ambulance or go to the nearest hospital emergency now.",
        safety: true,
      },
    ],
  },
  ...individualChecks,
  {
    path: bookingPath,
    label: "Book a health check",
    title: "Book a Free Health Check | Maya Pharmacy",
    description: "Book a free blood pressure, pulse, oxygen, weight and blood sugar check at Maya Pharmacy in Maitidevi or Kamal Pokhari.",
    keywords: "book health check Kathmandu; free blood pressure check booking",
    heading: "Book your free health check",
    intro: "Choose a store and a time. The check is free.",
    cta: { label: "Book my free check", href: "#booking" },
    sections: [
      {
        heading: "What to bring",
        text: "Bring your Maya ID. If you do not have one, we create it at the store, so please arrive a few minutes early. You can bring a list of your regular medicines if you wish. If your doctor has asked you to fast or prepare for a blood sugar check, please follow your doctor's advice.",
      },
      {
        heading: "Your appointment",
        text: "Once your booking is confirmed, please arrive 5 minutes early. To change or cancel, reply to your confirmation message.",
      },
      {
        heading: "About your check",
        text: "This check is a screening, not a diagnosis. Your pharmacist will explain your readings.",
        links: [{ label: "Learn about the free health checks", href: overviewPath }],
      },
    ],
  },
];
