# E9 · The pharmacist app

> **Epic goal:** understand an app built around multi-step flows (sign-in states, enrollment, AI review) and finish the two staff screens that are still placeholders.
>
> **CTO note:** pharmacists use this app all day at a busy counter. Every flow must survive interruptions, slow networks and retries without double-enrolling anyone.

[← Board](README.md) · Previous: [E8](08-customer-app.md) · Next: [E10 · Web portal](10-web.md)

**Run it:** `cd apps/pharmacist-mobile && pnpm dev`, press `w`, sign in as `pharmacist01`. Camera scanning needs a native development build; the gallery upload works everywhere.

---

### MHL-901 · An auth state machine instead of route guards

`Task` · 2 pts · After: MHL-404 · Labels: react, auth

**CTO brief:** there are three ways to protect screens in this monorepo. Knowing why each app chose its own will help you choose for the next one.

**Predict first**
1. This app never navigates to a `/login` route. How does it show the sign-in screen?
2. What happens on launch when the stored refresh token has expired?

**1. Context and derived state**
- *Learn:* a React **context** shares state with a whole subtree. `authState` is *derived* from three values (`isLoading`, `user`, `mustChangePassword`) instead of being stored, so it can never disagree with them. → [React: passing data deeply with context](https://react.dev/learn/passing-data-deeply-with-context)
- *Do:* read [auth-context.tsx](../../apps/pharmacist-mobile/src/lib/auth-context.tsx#L193-L199) and `AuthRouter` in [_layout.tsx](../../apps/pharmacist-mobile/src/app/_layout.tsx#L17-L27).

**2. Force a password change**
- *Do:* `db.staff.updateOne({ staffId: 'pharmacist01' }, { $set: { mustChangePassword: true } })`, sign out, sign in again.
- *Check:* the Change password screen appears before Home. Complete it.

**3. Compare the three patterns**
- *Do:* write a small table comparing this state machine, the customer app's launch `<Redirect>` ([app/index.tsx](../../apps/mobile/src/app/index.tsx)) and the web portal's layout guard ([(protected)/layout.tsx](../../apps/web/app/(protected)/layout.tsx)): where the decision happens, what users see while waiting, and how a forced step (like a password change) fits.

**Done when**
- [ ] Forced change observed
- [ ] Comparison table written

<details><summary>Senior's notes</summary>

- `AuthRouter` renders `LoginScreen`, `ChangePasswordScreen` or the router's `<Slot />` depending on `authState`. Protected routes are unreachable because they are not rendered.
- The silent refresh fails, tokens are cleared, and `authState` becomes `unauthenticated`. The same check runs whenever the app returns to the foreground.

</details>

---

### MHL-902 · Feature: code-expiry countdown in enrollment

`Story` · 2 pts · After: MHL-405, MHL-901 · Labels: react, ux, zustand

**As** a pharmacist, **I want** to see how long the customer's code stays valid, **so that** I know whether to wait or resend before it expires at the counter.

**Predict first**
1. The pharmacist goes back to lookup in the middle of enrollment. What should happen to the half-finished flow?
2. A slow "send code" response arrives after the pharmacist has already started a *different* enrollment. Why doesn't it overwrite the new one?

**1. Flow state outside React**
- *Learn:* a Zustand store can live outside components (`enrollmentStore.getState()`, `setState`, `subscribe`). The enrollment store also subscribes to the staff session, so it is wiped when a different staff member signs in. → [Zustand](https://github.com/pmndrs/zustand)
- *Do:* read [enrollment-store.ts](../../apps/pharmacist-mobile/src/lib/enrollment-store.ts) and [enrollment-client.ts](../../apps/pharmacist-mobile/src/lib/enrollment-client.ts#L36-L68).

**2. Stale async results**
- *Learn:* comparing `requestId` before applying a result discards answers that belong to an abandoned flow, a classic fix for races between async calls and navigation.
- *Do:* find every `requestId !== flow.requestId` check in [otp.tsx](../../apps/pharmacist-mobile/src/app/(app)/otp.tsx) and [enrollment-vitals.tsx](../../apps/pharmacist-mobile/src/app/(app)/enrollment-vitals.tsx).

**3. Build the countdown**
- *Do:* the OTP screen already ticks `now` every second and shows the resend timer. Add `const secondsLeft = Math.max(0, Math.ceil((flow.codeExpiresAt - now) / 1000))` and render "Code expires in m:ss" until it reaches zero. Add the string as `pharmacist-otp:code_expires_in` with a `{time}` placeholder in `en` and `ne`, use `message()` like the existing resend text, then run `pnpm i18n:generate`.
- *Check:* the countdown starts near 5:00 after a code is sent and resets when you resend.

**Done when**
- [ ] Countdown works in both languages
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- The `(app)` layout clears the enrollment store whenever the path leaves consent, OTP and vitals, so no half-finished proof lingers ([(app)/_layout.tsx](../../apps/pharmacist-mobile/src/app/(app)/_layout.tsx#L5-L10)).
- Each enrollment gets a fresh UUID. Late responses check that the store still holds *their* request id before writing anything.

</details>

---

### MHL-903 · A review UI for AI output

`Spike` · 3 pts · After: MHL-605 · Labels: react, ai-ux, safety

**CTO brief:** the review panel is where AI meets clinical responsibility. Every rule in it exists because skipping it could put a wrong medicine on a customer's record.

**Predict first**
1. The model streams line 3 while you are editing line 1. Why doesn't the final `complete` event overwrite your edit?
2. Corrections are sent every 1.5 s from an interval. How does that interval read the *latest* rows without restarting?

**1. Refs vs state**
- *Learn:* state changes re-render; refs hold the latest values for callbacks and intervals without re-rendering. `useLayoutEffect` keeps the refs in sync after each render. → [React: referencing values with refs](https://react.dev/learn/referencing-values-with-refs)
- *Do:* read [prescription-review.tsx](../../apps/pharmacist-mobile/src/components/prescription-review.tsx) lines 114–227 (refs and correction batching), then 229–374 (reading the prescription).

**2. Reconciliation**
- *Do:* find where the `complete` event merges the final lines with existing rows. Write down the rule it applies.

**3. Rules on both sides**
- *Do:* build a table: each rule the UI enforces (confirm every line, reasons for rejection, safety acknowledgement, a new flag revokes confirmation, manual entry needs a reason) next to the server check that enforces it again ([prescription.service.ts](../../apps/api/src/modules/health/prescription.service.ts#L306-L358)).

**4. Streaming off**
- *Do (needs a Gemini key):* set `EXPO_PUBLIC_PRESCRIPTION_STREAMING=false` in `apps/pharmacist-mobile/.env`, restart Metro with `pnpm exec expo start -c --port 8081`, and compare the experience.

**Done when**
- [ ] Rules table complete, with a server check for every UI rule
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- On `complete`, each final line keeps the existing row if one with the same `lineId` exists, so edits survive and only missing lines are added.
- The interval reads `currentRows.current`; refs are updated in `useLayoutEffect`, so the interval never sees stale data and never needs to restart.
- The server re-validates everything because a client can always be modified. UI rules are for usability; server rules are for safety.

</details>

---

### MHL-904 · Feature: wire Staff list and Add staff

`Story` · 5 pts · After: MHL-404, MHL-901 · Labels: feature, rbac

**As** a pharmacy admin, **I want** to see my staff and create accounts from the app, **so that** I can onboard a new pharmacist without asking an engineer.

**Predict first**
1. A pharmacist (not admin) opens the Add staff screen by deep link. What protects the API?
2. Showing a temporary password on screen: what are the risks, and what would you do instead in a later version?

**1. Role-based UI**
- *Learn:* hide actions a role cannot use, but always enforce on the server. UI checks are convenience; server checks are security.
- *Do:* in the staff [profile.tsx](../../apps/pharmacist-mobile/src/app/(app)/profile.tsx#L82-L91), show "Staff" and "Add staff" buttons only when `auth.user?.role === 'admin'`.

**2. Staff list**
- *Do:* replace the hard-coded card in [staff-list.tsx](../../apps/pharmacist-mobile/src/app/(app)/staff-list.tsx#L27-L32) with a `useQuery` call to `GET /staff-auth/staff` and render name, staff ID, role and status.

**3. Add staff**
- *Do:* in [add-staff.tsx](../../apps/pharmacist-mobile/src/app/(app)/add-staff.tsx), collect name and email, `POST /staff-auth/staff`, then show the returned staff ID and temporary password once, with a copy button and a "share it in person" note. Invalidate the staff list query.

**4. End to end**
- *Check:* an admin creates a pharmacist; that pharmacist signs in with the temporary password and is forced to change it (MHL-404).

**Done when**
- [ ] Admin flow works end to end; pharmacists never see the buttons
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- The API checks `role === 'admin'` in `requireAdmin`, so a deep link only reaches a 403.
- A password on screen can be photographed or seen over a shoulder. Better later: an SMS or email invitation link that lets the new staff member set their own password, expiring after one use.

</details>
