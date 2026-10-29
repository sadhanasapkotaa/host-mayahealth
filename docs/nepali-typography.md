# Nepali typography verification

Branch: `fix/nepali-font-clipping`.

## Cause and changes

The previous bundled Noto files declared 1350 ascent and 800 descent per 1000 units (2.15em). The replacement official files declare 896 ascent and 408 descent (1.304em). Constraining the previous font to the app's smaller line boxes is the strongest supported explanation for iOS clipping and low-looking input content; native device confirmation remains outstanding.

The shared localization layer selects actual Regular, Medium, SemiBold and Bold faces, detects translated text and placeholders and entered Devanagari, and uses a 1.5em minimum for Nepali Text without multiplying existing spacing. Single-line iOS inputs omit lineHeight; multiline fields retain sufficient spacing. Existing English defaults, input dimensions, padding, events, refs and accessibility scaling are retained. No screen offsets were added.

All apps load shared, unmodified hinted TTF files from NotoSansDevanagari v2.007. Source: https://github.com/notofonts/devanagari/releases/tag/NotoSansDevanagari-v2.007 . Release archive SHA256: `820c7da45b1e63562cb41c0a8cac5d9a4202312043a3a040ed1325857ef469b1`. OFL license is bundled beside the files.

No dependency installation or native configuration change is needed. Restart Metro with `pnpm --filter mobile start --clear` or `pnpm --filter pharmacist-mobile start --clear`. Existing development clients support expo-font runtime loading. Rebuild distributed app binaries to ship these assets; rebuild and redeploy web outputs.

## Checks performed

- `node scripts/typography.test.mjs`: 11 tests pass.
- Both Expo web exports and Next.js production build: pass.
- Pharmacist and web type checks: pass.
- Customer type check: fails only on existing navigation callback implicit-any types and QRCode component types.
- Both mobile lint commands: pass with existing warnings.
- Web lint: fails in unchanged carousel and vitals-panel effects (two errors).
- Theme guard, generated theme parity and git diff whitespace checks: pass.
- Translation catalog check: fails on two existing unused pharmacist login keys.
- Headless Chrome local fixture: visually inspected all eight sample strings, mixed English, placeholder, filled input, multiline input and button at 16px / 1.5 line height. No visible vertical clipping. This fixture does not establish native or complete app visual correctness.
- iPhone 11 and Pixel 10: not visually verified. Larger accessibility sizes and live switching on devices remain manual acceptance checks.

## Exact manual acceptance steps

1. Start the API using the existing project setup and start each Expo app using the commands above. On iPhone 11 open the development build and scan its Metro URL; on the Pixel 10 emulator launch the development build against the same Metro server. Use test accounts and avoid submitting clinical or enrollment changes.
2. Begin in English. Capture login labels, placeholders and buttons. Switch to Nepali with the existing toggle. Check headings, body text, labels, errors and button text for complete upper/lower marks and centered alignment.
3. On customer registration or a family name field, paste each of these: नमस्ते; विद्यार्थी; शिक्षा; हिँड्नुहोस्; नेपाली भाषा; कृपया आफ्नो नाम लेख्नुहोस्; दर्ता गर्नुहोस्; किँ. Check empty placeholders first, then filled, focused and blurred states. Move the cursor, select, replace and delete text. Repeat with `Maya विद्यार्थी 123` while English is selected.
4. In pharmacist enrollment, inspect name fields and fields with leading icons or password visibility controls. Check that labels remain above fields and icons and text stay centered. Trigger a safe required-field validation error.
5. In pharmacist health-check notes and the customer Maya composer, enter the samples on multiple lines. Wrap a long sentence, move the cursor and scroll. Check the first and last visible lines, including the composer's maximum-height state.
6. Inspect customer navigation labels, dashboard cards, titles and icon/button rows. Toggle English → Nepali → English repeatedly without restarting. Confirm values, focus and selection remain usable and English appearance returns to baseline. Translation-dependent wrapping may change, but controls must not jump from typography offsets.
7. On iPhone enable Settings → Accessibility → Display & Text Size → Larger Text, including an accessibility size. On Pixel enable Settings → Accessibility → Display size and text → Font size at a large setting. Repeat steps 2–6; verify wrapping, scrolling and complete glyphs without overlaps. Restore device settings afterward.
8. Run `pnpm --filter web dev`, `pnpm --filter mobile web`, and `pnpm --filter pharmacist-mobile web` separately. Repeat language switching and form checks in Chrome and Safari, at narrow/wide widths and 200% zoom.

## Follow-up: clipping after a language round trip

The first patch improved initial rendering, but the user still observed clipping on iPhone 11 login/registration after a cold launch, worsening after Nepali → English → Nepali. Native layout state is a hypothesis, not a verified root cause.

Final styles are now resolved afresh from the original base styles. On iOS, display Text gets a typography-derived native key so a font or leading change recreates its native layout. Single-line TextInput uses intrinsic leading in both languages and is never keyed by language. The pharmacist wrapper delegates that behavior to the shared resolver. No padding or component heights were increased.

The 11 passing tests include ten language round trips, immutable styles, English restoration, unchanged geometry and stable keys for non-typographic changes. Both affected Expo exports and mobile lint checks pass; pharmacist typecheck passes. Customer typecheck retains the pre-existing navigation/QRCode errors. No iPhone or Pixel native visual acceptance was performed for this follow-up.

A temporary development-only route, `/typography-preview`, compares direct native Text with the shared wrapper and includes filled, empty and multiline inputs. Open `mobile:///typography-preview` in a development build connected to Metro, or append `/--/typography-preview` to the project's Expo Go URL. Production renders a redirect to `/`; preview controls and logs are development-only. Keep this fixture until iPhone verification succeeds, then delete `apps/mobile/src/app/typography-preview.tsx`.

On iPhone 11, visit the preview and cycle Nepali → English → Nepali ten times. Compare each pair of sample lines. Metro logs `typography-layout` and `typography-lines`; compare repeated Nepali measurements. `typography-input-instance` should remain true during toggles, indicating the same input instance returned to its ref. Select part of the filled input and verify editing and cursor behavior after switching. Repeat on the real login/registration screen and at a larger accessibility text size. Repeat on Pixel 10 before accepting the patch. A toggle press may itself blur a field; verify no additional remount or value loss.

## Changed files

- `apps/mobile/assets/fonts/NotoSansDevanagari-Bold.ttf`
- `apps/mobile/assets/fonts/NotoSansDevanagari-OFL.txt`
- `apps/mobile/assets/fonts/NotoSansDevanagari-Regular.ttf`
- `apps/mobile/src/app/_layout.tsx`
- `apps/pharmacist-mobile/assets/fonts/NotoSansDevanagari-Bold.ttf`
- `apps/pharmacist-mobile/assets/fonts/NotoSansDevanagari-OFL.txt`
- `apps/pharmacist-mobile/assets/fonts/NotoSansDevanagari-Regular.ttf`
- `apps/pharmacist-mobile/src/app/_layout.tsx`
- `apps/pharmacist-mobile/src/components/localized-text.tsx`
- `apps/web/app/globals.css`
- `apps/web/app/layout.tsx`
- `packages/brand-assets/assets/fonts/NotoSansDevanagari-Bold.ttf`
- `packages/brand-assets/assets/fonts/NotoSansDevanagari-Medium.ttf`
- `packages/brand-assets/assets/fonts/NotoSansDevanagari-OFL.txt`
- `packages/brand-assets/assets/fonts/NotoSansDevanagari-Regular.ttf`
- `packages/brand-assets/assets/fonts/NotoSansDevanagari-SemiBold.ttf`
- `packages/i18n/src/components.tsx`
- `packages/i18n/src/typography.ts`
- `packages/theme/src/fonts.ts`
- `packages/theme/src/tokens.ts`
- `scripts/typography.test.mjs`
- `docs/nepali-typography.md` (this report).

- `apps/mobile/src/app/typography-preview.tsx` (temporary development comparison).
