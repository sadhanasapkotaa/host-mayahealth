# MayaHealth — Product Overview

| | |
| --- | --- |
| **Audience** | Product, partners, investors and new team members |
| **Scope** | What each app does today and how the Maya Points programme works, verified against the code on 13 Nov 2026 (commit `a1cc613`) |
| **Companions** | [technical-overview.md](technical-overview.md) (architecture, stack, security, infrastructure) · [flows.md](flows.md) (diagrams of every flow) |
| **Status labels** | **Live** works end to end · **Partial** works with stated limits · **UI only** screen exists without a backend · **Planned** described in docs, not built |

## 1. What MayaHealth is

MayaHealth gives every customer a personal health record anchored on a **Maya ID**. The record follows them across pharmacy visits and home. Pharmacies capture information at the counter:
- enrolling customers;
- measuring vitals;
- reading prescriptions;
- recording what was dispensed.

Customers then see and manage that record themselves, add their own reports and medicines, connect with family, track deliveries, earn **Maya Points** and ask an AI assistant general health questions.

The product is built for Nepal: Nepali mobile numbers are the identity, prices are in NPR, everything is available in English and Nepali, and dates follow Nepal time.

**Who uses it**

| User | App | Main jobs |
| --- | --- | --- |
| Customer | Customer app (Android) and web portal | Keep health information in one place, follow medicines, share connections with family, earn points |
| Pharmacist | Pharmacist app (Android) | Find or enroll customers, run health checks, review prescriptions, record visits |
| Pharmacy admin | API only today | Add and list staff for the pharmacy |

## 2. Feature map

| Feature | Customer app | Web portal | Pharmacist app | Status |
| --- | --- | --- | --- | --- |
| Sign-in with an SMS code (no passwords) | ✓ | ✓ | — | Live |
| Staff sign-in with staff ID and password | — | — | ✓ | Live |
| Maya ID and Maya Card with QR | ✓ | ✓ (copy, card view, QR) | shown in lookup | Live |
| Health overview and recent activity | ✓ | ✓ | — | Live |
| Current vitals (BP, pulse, blood sugar, SpO₂, weight) | ✓ view and edit | ✓ view and edit | ✓ view and edit | Live |
| Medicine list, dose times, next dose, refills | ✓ | ✓ | records via visits | Live |
| Prescription photo pre-fills medicines (AI) | ✓ | ✓ | full review workflow | Partial: synthetic samples only |
| Health reports upload with text extraction | ✓ | ✓ | — | Partial: synthetic samples only |
| Family connections | ✓ | ✓ + public invite page | — | Live |
| Delivery addresses and order tracking | ✓ | ✓ | — (no order screens) | Partial: orders created by pharmacy systems through the API |
| Ask Maya (AI health questions) | ✓ | ✓ | — | Live |
| Support tickets | — | ✓ | — | Live (web only) |
| Maya Points wallet | ✓ | ✓ | — | Live |
| Points redemption | — | — | Redeem screen | UI only |
| Profile and health details (DOB, address, blood group, allergies) | ✓ | ✓ | — | Live |
| English / Nepali | ✓ | ✓ | ✓ | Live (Nepali text awaiting native review) |
| Account deactivation | ✓ | ✓ | — | Live |
| Customer enrollment with consent | — | — | ✓ | Live |
| Health check (screening) | — | — | ✓ | Live |
| Record medicines and visit with total price | — | — | ✓ | Live |
| Daily dashboard and activity | — | — | ✓ | Live |
| Staff management | — | — | Add/list staff screens | UI only (admin API exists) |

## 3. Customer experience

### Getting started
- **Self sign-up:** enter a name and Nepali mobile number, then the 6-digit code from the SMS. The same screen signs existing customers in. Codes expire after 5 minutes and can be resent after 60 seconds.
- **Enrolled at a pharmacy:** a pharmacist creates the account after the customer gives consent and confirms their phone with an SMS code. The customer then signs in with their own code; staff never see a password or session.
- Signing in on a new device signs out the previous one.

### Maya ID and Maya Card
- A permanent ID (`MAYA-` + 12 characters), masked on the home screen with a reveal button.
- A Maya Card with a QR code to show at the pharmacy or a partner hospital. The web version adds a printable-style card view with blood group, date of birth, contact details and current vitals.

### My health
- **Overview:** counts of records, active medicines and allergies, plus the five most recent records.
- **Vitals:** blood pressure, pulse, random blood sugar, oxygen saturation and weight. Each reading shows when it was taken and whether the customer or a pharmacist entered it. A new reading replaces the old one; there is no history chart yet.
- **Medicines:** name, strength, form, dose, frequency, duration, dose times, start and end dates, quantity, refills, refill date, prescriber, pharmacy and notes. Medicines can be paused, reactivated or deleted. The list shows the next dose in Nepal time; there are no push reminders.
- **Prescription photo:** take or upload a photo and AI fills in the medicine details for the customer to check and edit before saving. Lines the AI is unsure about are marked for review. Currently restricted to synthetic (test) prescriptions.
- **Reports:** upload a PDF, JPEG or PNG up to 10 MB. The text is extracted and becomes searchable, and the report can be read in full. Only the text is kept, never the original file. Currently restricted to synthetic samples.
- **Health details:** blood group (including "Unknown") and allergies by type (medication, food, other), with an explicit "this list is accurate" confirmation.

### Family
- Invite someone by phone number; they receive an SMS with a link and join with their own account.
- Each person gives the connection their own private label (for example "Mother").
- **A connection shares display names only, never health information.** Either person can unlink at any time.
- Invitations expire after 7 days and can be resent, cancelled or declined.

### Delivery
- Save multiple delivery addresses (label, recipient, phone, street, city, landmark, instructions) and choose a default.
- Follow orders through *placed → confirmed → preparing → out for delivery → delivered*, with an estimated delivery time and notes from the pharmacy. The screen refreshes every 30 seconds.
- There is no checkout, payment or courier map. Orders are created by the pharmacy.

### Ask Maya
- A chat assistant for general health questions, with suggested starter questions and formatted answers.
- Maya states that it is not a doctor and encourages professional advice. It does not see the customer's records.

### Support (web)
- Send a request by category (account, health records, medications, family, rewards, other) and priority (normal, urgent), and see past requests and their status.

### Settings
- Switch between English and Nepali at any time; the choice follows the account to other devices.
- Edit name, date of birth (age is calculated), contact phone and address. Log out, or deactivate the account (data is kept; the account can no longer sign in).

## 4. Pharmacy experience

### Signing in
- Staff sign in with their staff ID and password. Accounts created with a temporary password must set a new one (at least 12 characters) before continuing.
- The session renews automatically while the app is in use.

### Home and dashboard
- Today's purchases, new enrollments and customers served at this pharmacy, with drill-down lists.
- Quick actions: find a customer, enroll a new customer, redeem points.

### Serving a customer
1. **Find customer** by phone. A match shows the Maya ID, current vitals (editable) and the customer's recorded medicines.
2. **No match → enroll:**
   - The customer reads a consent screen covering medical records, medications, better care and the customer's control.
   - An SMS code confirms the phone.
   - The pharmacist adds the name and any vitals measured.
   - A Maya ID is created.
3. **Choose a service:**
   - **Health check:**
     - Pick the hospital (City Care, Grande International, Norvic International, HAMS, Civil Service, Other) and doctor.
     - Measure the vitals and add notes.
     - Review the snapshot with the customer, confirm clinical eligibility when the pharmacy runs an approved protocol, and save. The customer's current vitals update immediately.
   - **Record medicines:**
     - Optionally scan or upload a prescription. Medicines appear line by line as the AI reads them, each matched against the pharmacy's drug catalog and flagged when something needs attention: controlled drug, implausible dose or quantity, unclear match, strength or form mismatch, unreadable text.
     - **The pharmacist must confirm or reject every line.** Flagged controlled or implausible lines need a reason and a safety acknowledgement.
     - Medicines can also be added by hand or carried over from the customer's record.
4. **Save the visit** with the total price in NPR. The medicines are added to the customer's record, the purchase is logged and purchase points are awarded. Saving is safe to retry on a poor connection.

### Not yet available
- **Redeem points:** the screen validates amounts (multiples of 100, at least 100, at most 50 % of the bill) but there is no redemption service behind it.
- **Staff management:** Add staff and Staff list screens are placeholders; the admin endpoints exist in the API.
- **Delivery orders:** there is no screen for creating or updating orders.

## 5. Maya Points programme

### Value
**100 Maya Points = NPR 100.** Points are tracked to two decimal places.

### Earning

| Way to earn | Points | Limits and conditions |
| --- | --- | --- |
| **Health Check** at a pharmacy | 20 | At most once per rolling 30 days. Must be recorded by staff, include all five measurements (blood pressure, pulse, random blood sugar, SpO₂, weight), be marked clinically eligible, and come from a pharmacy and staff member with a recorded Head Pharmacist sign-off of the approved protocol. Customer-entered readings never earn. |
| **Completing profile sections** | 10 each, 50 lifetime | Once each for: verified identity (name + verified phone), date of birth, address, blood group (Unknown counts), and confirmed allergies (an explicit confirmation, including "no known allergies"). Editing the allergy list removes the confirmation until it is confirmed again. |
| **Pharmacy purchases** | 1 per NPR 100 of the total | Awarded when a visit is saved. This is an older rule kept as-is; it sits outside the budget cap and control group below. |
| Family connections, hospital records, manually added medicines | 0 | Earning for these was switched off; the features still work. |

### Wallet
- **Balances:** available, pending, redeemed and expired, plus the next batch of points due to expire and when.
- **History:** every award and every expiry. Expired points appear as their own history entries.
- **Profile sections:** each shows its state: rewarded, complete, or not complete.

### Expiry
- Each award expires **12 calendar months** after it was earned (an award on 29 February expires on 28 February).
- Expiry is applied whenever the wallet is read, so balances are always current without a background job.

### Safeguards
- **Programme switch.** Health Check and profile awards only run when the programme is enabled and the data migration has been completed. When off, services continue and points are simply not issued.
- **Budget cap.** Health Check and profile points issued in the past 90 days may not exceed 2 % of member-linked revenue in the same period. With no revenue, nothing is issued.
- **Control group.** A fixed 20 % of members, chosen by a hash of their Maya ID, do not receive Health Check or profile points, so the programme's effect can be measured. They are never told, and no service is withheld.
- **Audit trail.** Every withheld award is recorded with its reason: programme off, control group, not eligible, already rewarded, budget cap or missing sign-off.
- **Infrastructure.** Awards run inside database transactions, which requires MongoDB to run as a replica set.

### Not built yet
From [maya-points-mvp.md](maya-points-mvp.md):
- redemption (oldest points first, confirmed with an SMS code);
- refunds and reversals;
- point-of-sale and billing integration;
- SMS notifications and keywords;
- printed receipts and Health Snapshots;
- clinical thresholds and referrals;
- finance exports and reconciliation;
- programme dashboards and control-group reporting.

All launch gates in that document still need sign-off before a commercial rollout.

## 6. Trust, privacy and safety

- **Consent at enrollment.** Pharmacists cannot create an account without the customer's consent and the code sent to their phone.
- **AI is assistive, not autonomous.** Prescription reading only pre-fills information; a person confirms every medicine. Dose safety is not assessed by the system. Real patient prescriptions and reports stay switched off until a paid AI plan and privacy approval are in place.
- **Ask Maya** gives general information only and never receives the customer's records.
- **Family connections** never expose health data.
- **Reports** keep the extracted text only; the uploaded file is discarded after processing.
- **Open items:** data-retention periods, data export and deletion, and the Ask Maya endpoint's lack of sign-in and rate limiting (see [technical-overview.md §6.5](technical-overview.md#65-known-security-gaps-13-nov-2026)).

## 7. Language and accessibility

- English and Nepali everywhere, switchable at any time. The first launch follows the device language, and the choice is saved to the account.
- Numbers, dates and clinical values always use Latin digits so readings stay unambiguous in both languages.
- Nepali text uses Noto Sans Devanagari with line spacing tuned to avoid clipped characters.
- Brand colours are checked against WCAG AA contrast in CI; four colour pairings are still below the target.
- All 1,021 Nepali strings are marked as drafts awaiting review by a native speaker.

## 8. Platforms and availability

| Platform | Availability |
| --- | --- |
| Customer app (Android) | Tester APKs through internal distribution |
| Pharmacist app (Android) | Tester APKs through internal distribution |
| Web portal | Runs in any modern browser; production hosting not yet defined |
| iOS / Google Play | Not yet in scope |

The apps need a connection: there is no offline mode and no push notifications.

## 9. Product status at a glance

**Live:**
- sign-in;
- Maya ID;
- vitals, medicines, family, Ask Maya, profile and settings;
- support (web);
- pharmacist enrollment, health checks, prescription review and visit recording;
- dashboard;
- points earning and wallet.

**Partial:**
- AI prescription reading and report extraction (synthetic samples only);
- delivery (no pharmacy-side screens).

**UI only:** points redemption, staff management screens.

**Planned:** redemption service, refunds, point-of-sale integration, notifications, printed receipts, clinical escalation, finance reporting, iOS and store releases.
