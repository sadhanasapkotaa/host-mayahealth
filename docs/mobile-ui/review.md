# Mobile UI consistency review

This pass covers `apps/mobile` and `apps/pharmacist-mobile`, preserving the Maya navy, cream, gold, Gilroy, and Devanagari identity.

## UI rules

- Use shared `Button`, `Card`, `textStyles`, and `uiStyles` from `@mayahealth/theme/components`. App `components/ui.tsx` supplies localized labels, headings, details, and notices.
- Primary actions have gold surfaces. Secondary actions have white surfaces with visible borders. Destructive actions have red surfaces. Back, Edit, Refresh, Cancel, and language selectors follow the same rule.
- Controls have at least 48-point touch targets. Labels wrap; headers and action rows wrap on narrow screens. Bottom navigation reserves room for two-line labels and larger system text.
- Group forms by purpose, show labels above inputs, and show saved information as labeled values. Use section headings and cards to distinguish related information.
- Keep loading, disabled, error, saved, empty, and selected states visible and accessible. Preserve translated accessibility labels and native font scaling.

## Coverage

| App        | Reviewed areas                                                                                                                                                                                                                                               |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Customer   | Welcome, login and OTP actions, overview, ID/QR controls, records, medication list and editor, vitals, Maya chat, More navigation, settings, rewards, family                                                                                                 |
| Pharmacist | Login, password change, dashboard, lookup/enrollment controls, service selection, consent, enrollment vitals, OTP, health check and snapshot, customer record, purchase, prescription review, activity, rewards redemption, profile, staff creation and list |

Notable changes include a wrapping vitals grid with source and time, grouped medication forms, labeled medical records, a structured customer history, and a visible dashboard activity Details action. Chat suggestions now insert the translated text rather than a translation key.

## Validation performed

- TypeScript checks passed for both apps.
- Production Expo web exports passed for both apps.
- English/Nepali catalog validation passed: 922 matching keys, no unused keys.
- Theme guard and generated theme checks passed. Newly used control and text color combinations meet their intended contrast thresholds.
- Chromium walkthrough navigated 50 route/language combinations at 393 × 852 using synthetic data: no horizontal overflow or runtime exceptions. Authentication/enrollment redirects still apply when route context is absent.
- An additional 12 checks used a 320-pixel viewport and 130% text enlargement, in both languages. The tab-bar clipping found during this check was corrected with short localized navigation labels, wrapping, and shared height/clearance calculations.
- Android Expo Go walkthrough inspected customer and pharmacist screens with synthetic records, medication, vitals, rewards, family, and staff data. Customer login and the medication editor were exercised. Screenshots include Expo Go development overlays.
- Full lint reports existing React hook errors (2 customer, 10 pharmacist) and existing warnings. No new lint findings were introduced. Lint is not reported as passing.

Local walkthrough screenshots and JSON results are in `/tmp/maya-ui-review`; these are temporary review artifacts, not production data or committed assets.

## Device acceptance still needed

- iOS simulator/device review, including safe areas, keyboard dismissal, and large system text. This Linux workspace has no iOS simulator.
- Native VoiceOver/TalkBack walkthrough and large system-text verification; browser enlargement is only a layout stress check.
- Real camera/gallery permissions, prescription extraction, QR scanning, SMS delivery, and live backend mutation flows. Synthetic fixtures verified presentation without production writes.
- A reproducible original-build screenshot comparison. The original native build did not advance beyond its splash screen during the baseline capture; that capture is not valid before/after evidence.
