# E11 · Design system and i18n

> **Epic goal:** understand how one set of brand tokens and one set of translations serve three apps, fix the accessibility debt the tooling already reports, and make the translation check green.
>
> **CTO note:** consistency across apps is a feature customers notice. Nepali support and readable contrast are not polish: they decide whether people can use the product at all.

[← Board](README.md) · Previous: [E10](10-web.md) · Next: [E12 · Quality and shipping](12-quality-shipping.md)

---

### MHL-1101 · One palette, three apps

`Task` · 2 pts · After: MHL-105 · Labels: design-system, tooling

**CTO brief:** a brand colour change should be one line in one file, and impossible to bypass by accident.

**Predict first**
1. How does a colour defined in TypeScript reach a Tailwind class in the web app?
2. Why does `theme-build.mjs` throw if `Colors.light !== Colors.dark`?

**1. Tokens as the single source**
- *Learn:* **design tokens** are named design decisions (colours, spacing, radius, type) stored as data and consumed by every platform. → [Design Tokens Community Group](https://www.designtokens.org/)
- *Do:* read [tokens.ts](../../packages/theme/src/tokens.ts): `brandColors` → `LightTheme` → `semanticColors`. React Native apps import these values directly; the web consumes generated CSS.

**2. Generate and check**
- *Do:* temporarily change `brandColors.teal`, run `pnpm theme:generate`, and see the change in [theme.css](../../packages/theme/src/theme.css), the web portal and the apps. Revert, then run `pnpm theme:check`.
- *Check:* `theme:check` fails while `theme.css` is out of date, and passes after regeneration.

**3. The guard**
- *Learn:* [check-theme.mjs](../../scripts/check-theme.mjs) rejects raw colours (`#hex`, `rgb()`) and Tailwind palette classes (`bg-red-500`) anywhere outside `packages/theme`.
- *Do:* add `className="bg-red-500"` to any web component and run `node scripts/check-theme.mjs apps/web` from the root. Then add `color: "#ff0000"` to a mobile style and run `node scripts/check-theme.mjs apps/mobile`. Remove both.
- *Check:* both runs fail and name the file.

**Done when**
- [ ] Token pipeline explained end to end
- [ ] Guard failures reproduced and removed

<details><summary>Senior's notes</summary>

- TypeScript tokens → `scripts/theme-build.mjs` → `theme.css` (`:root` variables plus `@theme inline` mappings) → Tailwind utilities like `bg-primary`.
- The brand currently has one palette (light). The throw stops anyone from assuming a dark theme exists. Adding dark mode means designing a second palette, not inverting the first.

</details>

---

### MHL-1102 · Feature: fix the four contrast failures

`Story` · 3 pts · After: MHL-1101 · Labels: accessibility, design-system

**As** a customer with low vision, or anyone in bright sunlight at a pharmacy counter, **I want** all text to meet WCAG AA contrast, **so that** I can read it.

**Predict first**
1. `pnpm contrast` reports 4 of 23 pairs below 4.5:1, yet CI passes. Why?
2. Can "muted" text be much lighter than "secondary" text and still pass AA at body size?

**1. How contrast is measured**
- *Learn:* WCAG contrast is `(L1 + 0.05) / (L2 + 0.05)`, using the relative luminance of the lighter and darker colours. AA needs 4.5:1 for normal text, and 3:1 for large text and UI components. → [WCAG 2.2: Contrast (Minimum)](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)
- *Do:* run `pnpm contrast` and read [contrast.mjs](../../scripts/contrast.mjs). Note the four `REVIEW` lines.

**2. Propose new values**
- *Do:* adjust `textMuted`, the warning text pairing and the success badge in [tokens.ts](../../packages/theme/src/tokens.ts) with the smallest change that passes, staying on-brand. `semanticColors['warning-foreground']` already exists for text on warning surfaces. Rerun `pnpm contrast` after each change.

**3. Make it strict**
- *Do:* run `node --experimental-strip-types scripts/contrast.mjs --strict`, then `pnpm theme:generate` and `pnpm theme:check`.
- *Check:* 23/23 pass. Take before/after screenshots of the customer home screen and the pharmacist review panel.

**4. Get sign-off**
- *Do:* write a short note for the designer: what changed, the ratios, and the screenshots. Brand colours are a product decision; engineers propose, design approves.

**Done when**
- [ ] Strict contrast passes
- [ ] Design note with screenshots ready

<details><summary>Senior's notes</summary>

- CI runs the script without `--strict`: it reports but does not fail, deliberately leaving these decisions to a person. Your change is what lets CI become strict.
- Barely: on white, navy text at about 70 % opacity is near the 4.5:1 line, and secondary text is already at 72 %. Either reserve muted text for large text, where 3:1 is allowed, or bring it close to secondary. Gold is fine for fills and borders, never for small text.

</details>

---

### MHL-1103 · Translations: ICU, generated types and a green CI

`Story` · 2 pts · After: MHL-1101 · Labels: i18n, ci · **Real fix**

**As** the team, **I want** the translation check in CI to pass, **so that** CI failures mean something again.

**Predict first**
1. Translation keys are plain strings like `"web-family:invite"` inside JSX. How is a typo caught?
2. Why do clinical numbers always use Latin digits, even in Nepali?

**1. How strings are resolved**
- *Learn:*
  - Catalogs are JSON per namespace and language.
  - [i18n-catalogs.mjs](../../scripts/i18n-catalogs.mjs) checks them and generates a typed `catalogs.ts`, so `MessageKey` is a union of every real key.
  - `LocalizedText` translates any child string that matches a key.
  - `message(key, values)` encodes a key plus its values, so stored messages re-translate when the language changes.

  → [i18next](https://www.i18next.com/) · [ICU message formatting](https://unicode-org.github.io/icu/userguide/format_parse/messages/)
- *Do:* read [core.ts](../../packages/i18n/src/core.ts) (`message`, `localize`, `formatNumber`).

**2. Add a plural**
- *Learn:* ICU plurals choose wording by count: `{count, plural, one {# medicine} other {# medicines}}`.
- *Do:* add such a string to `en` and `ne` in one namespace, use it via `message()` somewhere visible, run `pnpm i18n:generate` and `pnpm i18n:check`.

**3. Make CI green**
- *Do:* `pnpm i18n:check` currently lists 24 unused keys. Before deleting anything, search the code for each key's suffix in case a key is built dynamically (for example `` `common:points_${state}` ``). Then run `node scripts/i18n-catalogs.mjs --prune`, review the diff, and run `pnpm i18n:check`.
- *Check:* "… English/Nepali keys match; no unused keys".

**4. Translation quality**
- *Do:* open [review-status.json](../../packages/i18n/locales/review-status.json). Notice the script writes `"draft"` for every key on each run, so it is not a real review log. Write two sentences on how you would track native-speaker review instead.

**Done when**
- [ ] Plural string works in both languages
- [ ] `pnpm i18n:check` passes; a pull request ready

<details><summary>Senior's notes</summary>

- Typos are caught twice: the generated `MessageKey` type rejects unknown keys where code is typed with it, and `i18n:check` scans the source for `namespace:key` strings that do not exist.
- Devanagari digits would make readings like 120/80 harder to compare with printed devices and lab reports, so `formatNumber` and `formatDate` force the `latn` numbering system in both languages.

</details>

---

### MHL-1104 · Devanagari typography

`Spike` · 1 pt · After: MHL-1103 · Labels: i18n, typography

**CTO brief:** clipped Nepali text looked broken on iPhones and cost the team a full investigation. Learn what they found.

**Predict first**
1. Why would a font render fine in English but clip Nepali characters?
2. Why does the fix skip `lineHeight` on single-line iOS text inputs?

**1. Font metrics**
- *Learn:* each font declares ascent and descent. Devanagari marks above and below the letters need more vertical room than Latin. A line height smaller than the font's natural height clips them.
- *Do:* read [docs/nepali-typography.md](../nepali-typography.md) and [typography.ts](../../packages/i18n/src/typography.ts).

**2. Run the tests**
- *Do:* `node scripts/typography.test.mjs`.
- *Check:* 11 tests pass.

**3. See it**
- *Do:* in a development build, open the temporary `/typography-preview` route described in the doc and toggle the language a few times.

**Done when**
- [ ] Both predictions answered in your own words

<details><summary>Senior's notes</summary>

- The previously bundled font declared much larger ascent and descent (2.15 em) than the app's line boxes; the official files declare 1.304 em. Nepali text now gets at least 1.5 em line height.
- iOS single-line `TextInput` positions text with its own intrinsic leading; forcing `lineHeight` there shifted entered text. Multiline fields keep the explicit spacing.

</details>
