// Pharmacy-team templates for the website, WhatsApp and SMS. Substitute the
// order-specific values before display or delivery.
export const prescriptionStatusMessages = {
  received: {
    title: "We have your prescription",
    message: "Thank you. We have received your prescription and will have a pharmacist check it shortly. Order number: [number].",
  },
  underReview: {
    title: "Your prescription is under review",
    message: "A pharmacist is checking your prescription now. We usually reply within 10 minutes during opening hours. You do not need to do anything.",
  },
  question: {
    title: "Our pharmacist has a question for you",
    message: "To prepare your medicines safely, our pharmacist needs a little more information: [question]. Please reply to this message or call [number]. We will continue as soon as we hear from you.",
  },
  accepted: {
    title: "Your prescription is accepted",
    message: "Good news. Your prescription is accepted and we are preparing your medicines. Expected ready: [date, time] at [store]. A pharmacist will hand them over, and you pay at the store. Order number: [number].",
  },
  declined: {
    title: "We could not accept your prescription",
    message: "We are sorry. We could not accept this prescription because: [reason]. What you can do next: [next step]. If you would like to talk it through, call [number] and a pharmacist will help.",
  },
  partlyAvailable: {
    title: "Part of your order is ready",
    message: "Some of your medicines are ready at [store]. [Item] is not in stock today. We can [order it, expected [date]] or you may ask your doctor about an alternative. Please reply to tell us what you would like.",
  },
  readyForPickup: {
    title: "Your order is ready for pickup",
    message: "Your order is ready at Maya Pharmacy [store]. We will keep it until [date]. Please bring your Maya ID or the phone number you used, and the order number [number]. A pharmacist will hand it over and answer any questions.",
  },
  pickupReminder: {
    title: "Your order is still waiting for you",
    message: "A friendly reminder: your order [number] is ready at [store]. We will keep it until [date]. If you can no longer collect it, please let us know.",
  },
} as const;

export const prescriptionDeclineReasons = [
  {
    title: "Prescription too old",
    condition: "Prescription date is outside the validity period [●]",
    message: "This prescription is older than the period in which we can use it [validity: ●]. For your safety, please ask your doctor for a new prescription and upload it. We are here to help.",
  },
  {
    title: "Photo not clear",
    condition: "Text cannot be read",
    message: "We could not read your prescription clearly. Please take a new photo in good light, with the page flat and every word sharp, then upload it again.",
  },
  {
    title: "Photo cut off or pages missing",
    condition: "Edges cut or not all pages sent",
    message: "Part of your prescription is cut off or missing. Please upload a photo of the whole page, and every page if there is more than one.",
  },
  {
    title: "Glare or shadow",
    condition: "Reflections or dark photo",
    message: "Glare or shadow is covering part of the writing. Please move to a brighter place, avoid shining a flash on the paper, and try again.",
  },
  {
    title: "Not a prescription",
    condition: "File is another document",
    message: "The file you sent does not look like a prescription. Please upload the prescription from your doctor. If you need help, call [number].",
  },
  {
    title: "Doctor details missing",
    condition: "No doctor name, registration number or signature",
    message: "We could not see the doctor's name, registration number or signature on this prescription. Please ask your doctor or the clinic for a complete prescription and upload it.",
  },
  {
    title: "Patient name or date missing",
    condition: "No patient name or date",
    message: "The patient's name or the date is missing from this prescription. Please ask your doctor to complete it and upload it again.",
  },
  {
    title: "Original prescription needed",
    condition: "Medicine needs the paper original",
    message: "For this medicine, the law requires us to see the original paper prescription. Please bring it to [store]. A pharmacist will help you.",
  },
  {
    title: "Cannot supply this way",
    condition: "Medicine not supplied through upload",
    message: "We cannot supply this medicine through online upload. Please visit [store] with your prescription so a pharmacist can help you in person.",
  },
  {
    title: "Repeat or quantity not allowed",
    condition: "Refill too soon or quantity above prescription",
    message: "We cannot supply this refill yet because the prescription does not allow another supply now [or: because the quantity is more than prescribed]. Please speak with your doctor, or call us and a pharmacist will explain.",
  },
  {
    title: "Could not verify",
    condition: "Pharmacist cannot confirm details",
    message: "We could not confirm some details on this prescription. To keep you safe, we cannot supply the medicines yet. Please call [number] or visit [store] so a pharmacist can speak with you.",
  },
] as const;

export const healthCheckBookingConfirmation =
  "Your free health check at Maya Pharmacy [store] is booked for [date, time]. Please arrive 5 minutes early. To change or cancel, reply to this message. See you soon.";
