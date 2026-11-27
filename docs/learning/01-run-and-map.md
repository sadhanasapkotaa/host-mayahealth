# E1 · Run it, map it

> **Epic goal:** start every app locally, sign in as a pharmacist, and be able to say where any piece of code lives and why.
>
> **CTO note:** every later ticket assumes a working environment and a mental map. An hour here saves days of "where is this coming from?" later.

[← Board](README.md) · Next epic: [E2 · NestJS](02-nestjs.md)

---

### MHL-101 · Map the monorepo

`Spike` · 1 pt · After: — · Labels: tooling

**CTO brief:** in a monorepo one change can break three apps. Before you change anything, know who depends on whom.

**Predict first**
1. The API depends on one internal package; the Expo apps depend on six. Why might that be?
2. If you change a type in `packages/types`, which workspaces need to be type-checked again?

**1. Find the workspaces**
- *Learn:* a **workspace** is a folder with its own `package.json` inside one repository. pnpm links workspaces to each other instead of downloading them: `"@mayahealth/types": "workspace:*"` means "use the local copy". → [pnpm workspaces](https://pnpm.io/workspaces)
- *Do:* open [pnpm-workspace.yaml](../../pnpm-workspace.yaml) and the `dependencies` in [apps/mobile/package.json](../../apps/mobile/package.json). Then run `pnpm ls -r --depth -1`.
- *Check:* 11 entries: the root, 4 apps, 6 packages.

**2. Follow one import to its file**
- *Learn:* a package's `exports` field maps import paths to files. That is how `@mayahealth/types/phone` resolves to `src/phone.ts`. → [Node.js package exports](https://nodejs.org/api/packages.html#exports)
- *Do:* open [packages/types/package.json](../../packages/types/package.json), find `"./phone"`, and open the file it points to. Then search the repo for `normalizePhone`.
- *Check:* you can name four places that call the *same* `normalizePhone` (API, customer app, pharmacist app, web).

**3. Run the task graph**
- *Learn:* Turborepo runs scripts across workspaces in dependency order and caches results. `"dependsOn": ["^typecheck"]` means "type-check my dependencies first". Read the docs bundled with the installed version (they match exactly): `node_modules/turbo/docs/README.md`, then `core-concepts/`.
- *Do:* read [turbo.json](../../turbo.json). Run `pnpm typecheck` twice.
- *Check:* the second run reports cache hits and finishes in seconds.

**4. Draw it**
- *Do:* draw apps → packages in your notes and compare with [technical-overview §2.2](../technical-overview.md#22-shared-packages).

**Done when**
- [ ] Your graph matches the overview
- [ ] Both predictions answered, with the file that proves each answer

<details><summary>Senior's notes (open after you've tried)</summary>

- The API runs on Node and needs only shared *types and validation*. The UI packages (theme, i18n components, the React Native store) would pull React Native into the server.
- Every workspace that imports `@mayahealth/types` (api, mobile, pharmacist-mobile, web) must be re-checked. Turborepo handles this through `^typecheck`, which is why you run checks from the root.
- Notice `packages/types` mixes `.ts` files with `.js` + `.d.ts` pairs (`prescription`, `visit`). Ask yourself which runtimes load those files and why a plain-JS module with hand-written types might be the safest shared format. Bring your theory to a review.

</details>

**Go deeper:** Turborepo bundled docs, `crafting-your-repository/` · [Node.js ECMAScript modules](https://nodejs.org/api/esm.html)

---

### MHL-102 · Start MongoDB and look inside

`Task` · 1 pt · After: MHL-101 · Labels: infrastructure

**CTO brief:** the database is the system of record. You should be able to open it and read any collection in under a minute.

**Predict first**
1. The README says MongoDB "keeps running after Ctrl+C". Why would the team want that?
2. What happens to your data after `docker compose down`, and after `docker compose down -v`?

**1. Start the container**
- *Learn:* Compose starts containers from [docker-compose.yml](../../docker-compose.yml). `ports: "27017:27017"` publishes the database to your machine; the named volume `mongodb_data` keeps the data when the container is removed. → [Docker Compose](https://docs.docker.com/compose/)
- *Do:* `docker compose up -d mongodb`, then `docker ps`.
- *Check:* `mayahealth-mongodb` is "Up".

**2. Open a shell inside it**
- *Learn:* `mongosh` is MongoDB's command-line shell; `docker exec` runs a command inside a running container. → [MongoDB Shell](https://www.mongodb.com/docs/mongodb-shell/)
- *Do:* `docker exec -it mayahealth-mongodb mongosh mayahealth`, then `show collections` and `db.runCommand({ ping: 1 })`. If Git Bash replies "the input device is not a TTY", prefix the command with `winpty` or run it in PowerShell.
- *Check:* `{ ok: 1 }`. The collection list is empty until the API first starts.

**3. Notice what is *not* used**
- *Do:* read [technical-overview §1.5](../technical-overview.md#15-is-redis-used). Redis is in the Compose file, but nothing in the code uses it.
- *Check:* you can say where OTP codes and rate limits live instead.

**Done when**
- [ ] You can open `mongosh` on the project database
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- Keeping the database running between API restarts makes the `nest start --watch` loop fast. The API's `pnpm dev` script starts it for you anyway.
- `down` removes containers but keeps named volumes; `down -v` deletes the volumes too, which wipes the database. Use `-v` deliberately when you want a clean slate.

</details>

---

### MHL-103 · Configure the API and watch it refuse bad config

`Task` · 2 pts · After: MHL-102 · Labels: config, reliability

**CTO brief:** a server that boots with broken configuration fails later, in front of users. Failing at boot is a reliability feature.

**Predict first**
1. Why does the API insist that `OTP_HMAC_SECRET` is exactly 32 bytes encoded as base64?
2. Is it better for a missing API key to crash the boot or to fail when the feature is used? When would you choose each?

**1. Create the env file**
- *Learn:* the Twelve-Factor App keeps configuration in the environment, separate from code, and secrets out of git. `.env` files are git-ignored here; `.env.example` files hold placeholders. → [The Twelve-Factor App: Config](https://12factor.net/config)
- *Do:* run `pnpm setup` from the root. In `apps/api/.env` fill:
  - `JWT_SECRET`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`: any long random strings;
  - `OTP_HMAC_SECRET`: the output of `node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`;
  - `SPARROW_TOKEN=dev-placeholder` (real SMS will not work; MHL-205 fixes sign-in).
- *Check:* `git status` does not show `apps/api/.env`.

**2. Read the validation**
- *Learn:* Nest's `ConfigModule` accepts a `validate` function. If it throws, the app never starts. → [NestJS configuration](https://docs.nestjs.com/techniques/configuration)
- *Do:* read [app.module.ts](../../apps/api/src/app.module.ts#L19-L26), then [prescription.config.ts](../../apps/api/src/prescription.config.ts) and [otp.config.ts](../../apps/api/src/otp.config.ts).
- *Check:* you can list every condition that stops the boot.

**3. Break it on purpose**
- *Do:* set `OTP_HMAC_SECRET=short`, run `pnpm dev` in `apps/api`, read the error, then restore the real value.
- *Check:* the error names the exact variable and its expected format.

**4. Boot for real**
- *Do:* `pnpm dev` in `apps/api`. Send the *Liveness* request in [requests.http](requests.http) (or `curl http://localhost:3001/`).
- *Check:* `Hello World!`

**Done when**
- [ ] API running locally, no secrets in `git status`
- [ ] You triggered and fixed one boot failure

<details><summary>Senior's notes</summary>

- 32 random bytes is the standard key size for HMAC-SHA256. Base64 keeps it copy-pasteable, and the regex (43 characters + one `=`) is exactly what 32 bytes looks like in base64.
- Crash at boot when the feature is core (database, auth secrets, SMS for sign-in). Fail at use time when the feature is optional; here Groq is checked only when Ask Maya is called (`ai.service.ts`). Gemini is a middle case: only validated when `PRESCRIPTION_ENABLED=true`.

</details>

---

### MHL-104 · Seed data and sign in as a pharmacist

`Task` · 1 pt · After: MHL-103 · Labels: auth, data

**CTO brief:** demo data you can recreate in seconds makes every developer productive and every demo reliable.

**Predict first**
1. What happens if you run the seed script twice? Will you get two pharmacists?
2. The README lists demo credentials. Are they right?

**1. Seed**
- *Learn:* an **upsert** updates a document if it exists or inserts it if not; `$setOnInsert` fields are written only on insert. That makes the script safe to rerun. → [MongoDB upsert](https://www.mongodb.com/docs/manual/reference/method/db.collection.updateOne/)
- *Do:* read [seed-local-pharmacist.ts](../../apps/api/scripts/seed-local-pharmacist.ts), then run `pnpm --filter api seed:local-pharmacist` and `pnpm --filter api seed:local-customer`.
- *Check:* `db.staff.find()` and `db.members.find()` in `mongosh` each show one document, even after running twice.

**2. Sign in as staff**
- *Learn:* staff authenticate with an ID and password and get two JWTs: a short-lived access token and a longer refresh token. Full detail comes in E4.
- *Do:* send *Staff login* in [requests.http](requests.http).
- *Check:* the response has `accessToken`, `refreshToken` and `staff.pharmacyId = "city-care-01"`.

**3. Look inside the token without leaking it**
- *Learn:* a JWT is `header.payload.signature`, and the payload is only base64url-encoded, **not encrypted**. Never paste real tokens into websites. → [RFC 7519](https://datatracker.ietf.org/doc/html/rfc7519)
- *Do:* `node -e "console.log(JSON.parse(Buffer.from(process.argv[1].split('.')[1],'base64url')))" <accessToken>`
- *Check:* you see `staffId`, `pharmacyId`, `role`, `sessionId`, and `exp - iat = 900` (15 minutes).

**Done when**
- [ ] Staff login works and you decoded the payload
- [ ] You found the README/seed mismatch and know which one to trust

<details><summary>Senior's notes</summary>

- The README says `maya-pharma-01 / MayaLocal-2026!`, but the script defaults to `pharmacist01 / test@12345678` unless `LOCAL_PHARMACIST_*` variables are set. When docs and code disagree, the code wins, and you fix the docs.
- Anyone holding the access token can read its payload, so never put secrets or personal data in JWT claims.

</details>

---

### MHL-105 · Run the three clients

`Task` · 2 pts · After: MHL-104 · Labels: frontend, cors

**CTO brief:** the API is only half the product. You should be able to run any client against your local API on demand.

**Predict first**
1. A phone on Wi-Fi calls `http://localhost:3001`. Where does that request go?
2. Why must the web portal's origin be in `CORS_ORIGINS` while the native apps need nothing?

**1. Web portal**
- *Learn:* `NEXT_PUBLIC_*` variables are inlined into the browser bundle at build or dev time. They are public, so only the API URL belongs there. The Next.js docs bundled at `apps/web/node_modules/next/dist/docs/` match the installed version, so prefer them over the website.
- *Do:* `cd apps/web && pnpm dev`, then open http://localhost:3000.
- *Check:* you are redirected to `/login`.

**2. Pharmacist app on Expo web**
- *Learn:* Expo inlines `EXPO_PUBLIC_*` variables when Metro bundles. After changing one, restart with `expo start -c`. → [Expo environment variables](https://docs.expo.dev/guides/environment-variables/)
- *Do:* `cd apps/pharmacist-mobile && pnpm dev`, press `w`, then sign in as `pharmacist01`.
- *Check:* the home screen shows today's stats (zeros).

**3. Customer app on Expo web**
- *Do:* `cd apps/mobile && pnpm dev`, press `w`.
- *Check:* the sign-in screen loads. Sign-in itself needs an SMS (MHL-205).

**4. Break CORS on purpose**
- *Learn:* browsers enforce CORS. The API answers only allowed origins ([app.setup.ts](../../apps/api/src/app.setup.ts#L17-L36)). Native apps are not browsers, so CORS does not apply to them. → [MDN: CORS](https://developer.mozilla.org/en-US/docs/Web/HTTP/CORS)
- *Do:* remove `http://localhost:3000` from `CORS_ORIGINS`, restart the API, and try the web sign-in. Read the browser console, then restore the value.
- *Check:* you saw the CORS error and can explain it.

**Done when**
- [ ] All three clients load against your local API
- [ ] You produced and explained a CORS error

<details><summary>Senior's notes</summary>

- On a phone, `localhost` is the phone itself. Use your PC's LAN IP; on the Android emulator the host is `10.0.2.2`. `@mayahealth/api` turns a bare host like `10.0.2.2` into `http://10.0.2.2:3001` ([packages/api](../../packages/api/src/index.ts#L31-L52)).
- CORS protects *users' browsers* from other websites reading responses with their credentials. It is not an API access control: curl and native apps ignore it entirely.

</details>
