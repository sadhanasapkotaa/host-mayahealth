# E8 · The customer app (Expo)

> **Epic goal:** build screens in the Expo customer app: file-based routing, server state with TanStack Query, sessions, device APIs. Ship one real feature-parity gap.
>
> **CTO note:** the customer app is the product most people will see. Expo lets one TypeScript team ship Android (and later iOS and web) from one codebase, if you respect its conventions.
>
> **Version warning:** this is Expo SDK 58. Use the versioned docs at [docs.expo.dev/versions/v58.0.0](https://docs.expo.dev/versions/v58.0.0/), as the app's own [AGENTS.md](../../apps/mobile/AGENTS.md) says. Older tutorials may not match.

[← Board](README.md) · Previous: [E7](07-points.md) · Next: [E9 · Pharmacist app](09-pharmacist-app.md)

**Run it:** `cd apps/mobile && pnpm dev`, then press `w` for the web build, or open it on an emulator or phone with `EXPO_PUBLIC_API_BASE_URL` set for that device (MHL-105).

---

### MHL-801 · File-based routing and route groups

`Task` · 2 pts · After: MHL-205 · Labels: expo-router

**CTO brief:** navigation is architecture in a mobile app. Where a file sits decides the URL, the navigator and the back behaviour.

**Predict first**
1. How does the app decide between the sign-in screen and Home at launch?
2. What does `href: null` do to a tab?
3. Why do `(auth)` and `(app)` have parentheses?

**1. Files are routes**
- *Learn:* in Expo Router every file under `src/app` is a route. `_layout.tsx` defines the navigator for its folder (Stack, Tabs), and folders in parentheses are **route groups**: they organise files without appearing in the URL. → [Expo Router introduction](https://docs.expo.dev/router/introduction/)
- *Do:* map the tree in `apps/mobile/src/app` to screens and compare with [flows.md §2.1](../flows.md#21-customer-app-screen-map).

**2. Session bootstrap**
- *Learn:* the root `index.tsx` reads the stored session and renders a `<Redirect>`. Nothing is shown until that decision is made.
- *Do:* read [app/index.tsx](../../apps/mobile/src/app/index.tsx). On the web build, clear site data (DevTools → Application → Local storage) and reload.
- *Check:* you land on sign-in.

**3. Feature: a Help screen**
- *Do:*
  1. Create `src/app/(app)/more/help.tsx` using `PortalPage` (see [settings.tsx](../../apps/mobile/src/app/(app)/more/settings.tsx)), with three questions and answers.
  2. Add a `help` entry to `destinations` in [more/index.tsx](../../apps/mobile/src/app/(app)/more/index.tsx#L15-L52) with icon `help-circle-outline`, and render it.
  3. Add the strings to `en` and `ne` catalogs (`common:` namespace), then run `pnpm i18n:generate`.
- *Check:* More → Help opens, the back button returns to More, and `pnpm --filter mobile typecheck` is green.

**Done when**
- [ ] Help screen works in both languages
- [ ] Three predictions answered

<details><summary>Senior's notes</summary>

- `index.tsx` + `getSession()` + `<Redirect>`. The pharmacist app uses a different pattern (MHL-901). Compare them.
- `href: null` keeps the route registered but hides its tab button: `family`, `activities` and `profile` are reachable only by navigation.
- Groups give you separate layouts (auth screens without tabs) without changing URLs.

</details>

---

### MHL-802 · Feature: support tickets on mobile

`Story` · 3 pts · After: MHL-801 · Labels: tanstack-query, feature-parity

**As** a customer using the app, **I want** to contact support and see my requests, **so that** I don't have to switch to the website.

**Predict first**
1. Where is "who is signed in" kept, and where is "my medicines list" kept? Why two different tools?
2. What would go wrong if the query key were just `["support"]` and two people shared a phone?

**1. Server state vs client state**
- *Learn:* **TanStack Query** caches *server* data (fetch, cache, refetch, invalidate). **Zustand** holds small *client* state (the signed-in member). **SecureStore** persists secrets across launches. → [TanStack Query overview](https://tanstack.com/query/latest/docs/framework/react/overview) · [Query keys](https://tanstack.com/query/latest/docs/framework/react/guides/query-keys) · TkDodo, [Practical React Query](https://tkdodo.eu/blog/practical-react-query) · [Zustand](https://github.com/pmndrs/zustand)
- *Do:* read [customer-query.ts](../../apps/mobile/src/lib/customer-query.ts), [session-store.ts](../../apps/mobile/src/lib/session-store.ts) and [auth-storage.ts](../../apps/mobile/src/lib/auth-storage.ts).

**2. Build the screen**
- *Do:* create `src/app/(app)/more/support.tsx`:
  - list tickets with `useCustomerQuery("support", ...)` calling `GET /health/support/tickets`;
  - add a small form (subject, message, category) that posts to the same path;
  - call `refreshCustomerData()` after a successful post;
  - add a More destination for it.

  The [web support page](../../apps/web/app/(protected)/support/page.tsx) shows the categories and the API contract.

**3. Prove parity**
- *Check:* a ticket created on mobile appears on the web page, and vice versa.

**Done when**
- [ ] Create and list tickets on mobile, in both languages
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- Session: Zustand in memory plus SecureStore on disk. Medicines: TanStack Query, because it is server data with a lifecycle (stale, refetch, invalidate).
- A key without the member id would serve one person's cached tickets to the next person on that device. The repo's keys include the member id for exactly this reason, and sign-out clears the cache.

</details>

---

### MHL-803 · Interceptors and single-flight refresh

`Spike` · 2 pts · After: MHL-402, MHL-801 · Labels: networking, auth

**CTO brief:** expired tokens must be invisible to users. One refresh, then every waiting request continues.

**Predict first**
1. Three requests get a 401 at the same moment. How many refresh calls happen?
2. If the refresh fails, what happens to those three requests and to the user?

**1. Read the interceptors**
- *Learn:* Axios interceptors run before every request (add the token) and after every response (catch 401, refresh, replay). → [Axios interceptors](https://axios-http.com/docs/interceptors)
- *Do:* read [client.ts](../../apps/mobile/src/lib/api/client.ts#L26-L100). Find `refreshPromise` and the `_retry` flag.

**2. Watch it happen**
- *Do:* on a branch, change the customer access-token lifetime from `'15m'` to `'1m'` in [auth.module.ts](../../apps/api/src/modules/auth/auth.module.ts#L47-L56). Use the web build for two minutes with DevTools → Network open, then revert.
- *Check:* one `POST /auth/refresh`, followed by replays of the failed requests.

**Done when**
- [ ] Refresh observed and both predictions answered

<details><summary>Senior's notes</summary>

- One. The first 401 creates `refreshPromise`; the others await the same promise.
- All three are rejected, the session and cache are cleared, and the app navigates to sign-in. Public `/auth/*` calls are excluded so a wrong code never triggers a refresh loop.

</details>

---

### MHL-804 · Camera, files and image compression

`Task` · 2 pts · After: MHL-801 · Labels: device, media

**CTO brief:** phone photos are 5–15 MB, and our extraction endpoint accepts 2 MB. Getting the image there quickly, readable and without leaking files is real engineering.

**Predict first**
1. Why compress on the phone when the server checks the size anyway?
2. What happens to the temporary JPEG after upload?

**1. Pick and resize**
- *Learn:* `expo-image-picker` asks for permission and returns an asset; `expo-image-manipulator` resizes and re-encodes; React Native's `FormData` takes `{ uri, name, type }` objects instead of `Blob`s. → [ImagePicker](https://docs.expo.dev/versions/v58.0.0/sdk/imagepicker/) · [ImageManipulator](https://docs.expo.dev/versions/v58.0.0/sdk/imagemanipulator/)
- *Do:* read [prescription.service.ts](../../apps/mobile/src/services/prescription.service.ts#L7-L80). On a branch, log the size of each attempt in the quality loop and try a large photo.

**2. Compare with the web**
- *Do:* read the browser version in [prescription-upload.ts](../../apps/web/lib/prescription-upload.ts#L11-L55) (canvas + `toBlob`). List three similarities and two differences.

**Done when**
- [ ] Size log observed for at least two images
- [ ] Comparison written

<details><summary>Senior's notes</summary>

- Upload time on mobile data, server memory (uploads are held in memory), and the 2 MB limit. Rejecting after a slow upload is the worst experience.
- It is deleted in a `finally` block, so files are cleaned up even when the upload fails. Prescription photos are sensitive; do not leave copies around.

</details>

---

### MHL-805 · (Optional) Build a tester APK with EAS

`Task` · 2 pts · After: MHL-801 · Labels: release

**CTO brief:** knowing how a binary reaches testers matters, but this needs an Expo account and access to the team's EAS project, so it is optional.

**1. Read before you build**
- *Learn:* EAS Build compiles in the cloud using a **profile** ([eas.json](../../apps/mobile/eas.json)) and an EAS **environment** that holds `EXPO_PUBLIC_*` values; [app.config.ts](../../apps/mobile/app.config.ts) adjusts the static `app.json` at build time. → [EAS Build](https://docs.expo.dev/build/introduction/) · [docs/eas-apk.md](../eas-apk.md)
- *Do:* answer: which API URL does a preview APK call, and why does changing it need a new build?

**2. Build (only with team access, or on your own fork)**
- *Do:* follow [docs/eas-apk.md](../eas-apk.md). Never change the team's `owner` or `projectId` on `main`.

**Done when**
- [ ] Questions answered; APK built if you have access

<details><summary>Senior's notes</summary>

- The value of `EXPO_PUBLIC_API_BASE_URL` in the EAS `preview` environment is compiled into the JavaScript bundle. No OTA updates are configured, so a new URL means a new binary.

</details>
