# E2 · How a request travels through NestJS

> **Epic goal:** explain how modules, controllers, services, guards and pipes cooperate, and use dependency injection to swap an implementation safely.
>
> **CTO note:** NestJS is the backbone of the platform. Engineers who understand the request lifecycle write endpoints that are secure and testable by default.

[← Board](README.md) · Previous: [E1](01-run-and-map.md) · Next: [E3 · MongoDB](03-mongodb.md)

---

### MHL-201 · Trace `GET /members/me` end to end

`Spike` · 2 pts · After: MHL-105 · Labels: nestjs

**CTO brief:** if you can trace one authenticated request from the socket to the database and back, you can debug any endpoint.

**Predict first**
1. Who checks the token: the controller method or something that runs before it?
2. Where does `request.user` come from?
3. A member is deactivated while still holding a valid access token. What should the next request return?

**1. The route**
- *Learn:* a **controller** maps HTTP routes to methods with decorators: `@Controller('members')` sets the prefix and `@Get('me')` the path. Controllers should be thin: read the input, call a service, return the result. → [NestJS controllers](https://docs.nestjs.com/controllers)
- *Do:* open [members.controller.ts](../../apps/api/src/modules/identity/members.controller.ts#L123-L127).
- *Check:* you can say which method handles the route and what it delegates to.

**2. The guard**
- *Learn:* a **guard** decides whether a request may continue. `JwtAuthGuard` extends Passport's `AuthGuard('jwt')`, which runs the strategy registered under the name `'jwt'`. Whatever the strategy's `validate()` returns becomes `request.user`. → [NestJS guards](https://docs.nestjs.com/guards) · [NestJS Passport recipe](https://docs.nestjs.com/recipes/passport)
- *Do:* open [jwt-auth.guard.ts](../../apps/api/src/modules/auth/guards/jwt-auth.guard.ts) and [jwt.strategy.ts](../../apps/api/src/modules/auth/strategies/jwt.strategy.ts#L26-L53).
- *Check:* you can list the three checks `validate()` makes after the signature is verified.

**3. The service**
- *Learn:* **providers** (services) hold business logic. Nest creates them once and injects them into constructors. → [NestJS providers](https://docs.nestjs.com/providers)
- *Do:* follow `getProfile` in [members.service.ts](../../apps/api/src/modules/identity/members.service.ts#L114-L118) into [member-profile.ts](../../apps/api/src/modules/identity/member-profile.ts).
- *Check:* you can explain why the API never returns the raw Mongoose document.

**4. The whole lifecycle**
- *Learn:* Nest's order is middleware → guards → interceptors → pipes → handler, with exception filters wrapping everything. → [NestJS request lifecycle](https://docs.nestjs.com/faq/request-lifecycle)
- *Do:* add the custom middleware and CORS from [app.setup.ts](../../apps/api/src/app.setup.ts) to your trace. Send *Who am I* in [requests.http](requests.http) once MHL-205 is done.
- *Check:* your notes list at least six files in the order the request touches them.

**Done when**
- [ ] An ordered trace of the request, with file links
- [ ] All three predictions answered

<details><summary>Senior's notes</summary>

- The guard runs before the handler, so the controller never sees an unauthenticated request.
- `request.user` is the return value of `JwtStrategy.validate()`: `{ memberId, mayaId, sessionId }`.
- Deactivation takes effect immediately, because `validate()` re-reads the member and checks the session on every request. The cost is two database reads per request; the benefit is instant revocation. Compare with the staff strategy in MHL-402.

</details>

---

### MHL-202 · Read the module graph, then break DI on purpose

`Task` · 2 pts · After: MHL-201 · Labels: nestjs, di

**CTO brief:** most "Nest can't resolve dependencies" errors cost juniors hours. Learn to read that error once, deliberately.

**Predict first**
1. `HealthService` injects `MembersService`. How does Nest know where to get it?
2. Why is the Member model registered with `MongooseModule.forFeature` in more than one module?

**1. Imports and exports**
- *Learn:* a **module** groups providers. A provider is visible to another module only if its module **exports** it and the other module **imports** that module. → [NestJS modules](https://docs.nestjs.com/modules)
- *Do:* compare [identity.module.ts](../../apps/api/src/modules/identity/identity.module.ts#L43) (exports) with [health.module.ts](../../apps/api/src/modules/health/health.module.ts#L48-L55) (imports).
- *Check:* you can draw the arrows IdentityModule → AuthModule → RewardsModule and HealthModule → IdentityModule.

**2. Break it**
- *Learn:* Nest builds a dependency graph at boot. A missing provider stops the boot with an error that names the class and the constructor position (`?`) it could not resolve.
- *Do:* on a branch, remove `MembersService` from `IdentityModule`'s `exports`. Run `pnpm dev`, read the whole error, then restore the line.
- *Check:* you can explain what the `?` in the message points at.

**3. Compare with the reference diagram**
- *Do:* compare your drawing with [technical-overview §5.2](../technical-overview.md#52-module-map).

**Done when**
- [ ] You reproduced and explained the DI error
- [ ] Your module graph matches the reference

<details><summary>Senior's notes</summary>

- Models are providers too. A module can inject a model if it registers it with `forFeature`, or imports a module that exports `MongooseModule` (IdentityModule does). Registering the same model in several modules is legal but easy to drift on; know both patterns.
- Guards work across modules without imports because Passport strategies are registered globally when their provider is created. That is why `HealthModule` can use `StaffJwtGuard`.

</details>

**Go deeper:** Martin Fowler, [Inversion of Control Containers and the Dependency Injection pattern](https://martinfowler.com/articles/injection.html)

---

### MHL-203 · Feature: `GET /status` health endpoint

`Story` · 3 pts · After: MHL-202 · Labels: nestjs, ops

**As** the on-call engineer, **I want** `GET /status` to report version, uptime and database state, **so that** I can check a deployment in one request.

**Predict first**
1. Should this endpoint require authentication? What must it *never* reveal?
2. Why not just add a method to `AppController`?

**1. Scaffold a module**
- *Learn:* the usual unit is module + controller + service. This API is ESM with `nodenext` resolution, so relative imports end in `.js` even in `.ts` files. Copy the style of [ai.module.ts](../../apps/api/src/modules/ai/ai.module.ts). → [NestJS CLI](https://docs.nestjs.com/cli/overview)
- *Do:* create `src/modules/status/status.module.ts`, `status.controller.ts` (`@Controller('status')`, `@Get()`) and `status.service.ts`.

**2. Inject the database connection**
- *Learn:* `@InjectConnection()` gives you the Mongoose connection; `readyState === 1` means connected. → [NestJS MongoDB](https://docs.nestjs.com/techniques/mongodb)
- *Do:* return `{ status: 'ok', uptimeSeconds: Math.round(process.uptime()), database: connection.readyState === 1 ? 'up' : 'down' }`.

**3. Register and test**
- *Do:* add `StatusModule` to `imports` in [app.module.ts](../../apps/api/src/app.module.ts). Send *Status* in [requests.http](requests.http).
- *Check:* JSON with `database: "up"`. Run `docker stop mayahealth-mongodb`, call it again, observe, then start the container again.

**4. Think about exposure**
- *Learn:* public endpoints leak information if you are careless: versions, hostnames, environment variables. → [OWASP API8:2023 Security Misconfiguration](https://api-security.owasp.org/editions/2023/en/0x11-t10)
- *Do:* write two lines in your notes on what you deliberately left out.

**Done when**
- [ ] `GET /status` works and reports the database going down
- [ ] Typecheck green (`pnpm --filter api typecheck`)

<details><summary>Senior's notes</summary>

- Keep it public but boring: no versions of dependencies, no hostnames, no environment values. Monitoring needs "up/down", not your configuration.
- A dedicated module keeps `AppModule` a composition root and makes the feature testable in isolation (you will test it in MHL-1201).
- Distinguish **liveness** ("the process runs") from **readiness** ("it can serve: the database is up"). Load balancers use the second.

</details>

---

### MHL-204 · DTOs and the global ValidationPipe

`Task` · 2 pts · After: MHL-201 · Labels: nestjs, validation, security

**CTO brief:** validation at the edge is our first line of defence against bad data and over-posting attacks.

**Predict first**
1. A client sends `{ "phoneNumber": "9800000001", "purpose": "login", "isAdmin": true }` to `/auth/otp/request`. What happens?
2. Which is safer for `PATCH /members/me`: a DTO class or `@Body() body: unknown`?

**1. Read the pipe settings**
- *Learn:* `ValidationPipe` with `whitelist` strips unknown properties, `forbidNonWhitelisted` rejects them, and `transform` turns the JSON into DTO class instances. → [NestJS validation](https://docs.nestjs.com/techniques/validation)
- *Do:* read [app.setup.ts](../../apps/api/src/app.setup.ts#L38-L44) and [otp.dto.ts](../../apps/api/src/modules/auth/dto/otp.dto.ts). Notice that `@Transform` normalises the phone *before* `@Matches` validates it.

**2. Trigger it**
- *Do:* send *Validation demo* in [requests.http](requests.http). Then send a phone with spaces, `"+977 9800000001"`.
- *Check:* `property isAdmin should not exist`, and "Enter a valid Nepal mobile number" for the spaced number.

**3. Over-posting**
- *Learn:* **mass assignment** happens when an API copies client fields straight into a database update, so a client can set `isActive` or `mayaId`. → [OWASP Mass Assignment Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html)
- *Do:* after MHL-205, send *Mass-assignment attempt*.
- *Check:* `400` with `property mayaId should not exist`.

**4. Two styles in one codebase**
- *Do:* compare the DTO approach with [validateVitals](../../apps/api/src/modules/identity/vitals.service.ts#L15-L43) (manual validation of an `unknown` body). Write three trade-offs.

**Done when**
- [ ] Two 400 responses produced and explained
- [ ] Trade-offs written

<details><summary>Senior's notes</summary>

- Predictions: `400` (forbidden property); and a DTO is safer *by default* because unknown fields are rejected without you remembering to.
- Manual validation shines for dynamic shapes (vitals accepts any subset of known keys with cross-field rules: both BP values together). DTOs shine for fixed shapes and give you documentation for free. The danger zone is `unknown` bodies that are spread into an update; this repo avoids that with explicit allowlists (see MHL-502).

</details>

---

### MHL-205 · Feature: development-only console SMS channel

`Story` · 3 pts · After: MHL-202 · Labels: nestjs, di, auth, dx

**As** a developer without Sparrow SMS credentials, **I want** sign-in codes printed in the API log during development, **so that** I can sign in as a customer locally, **without** any way to switch this on in production.

**Predict first**
1. Open `db.otp_challenges.find()` after requesting a code. Can you read the code? Why not?
2. Why is the SMS sender injected through a token (`OTP_CHANNEL`) instead of importing `SparrowSmsService` directly?

**1. Find the seam**
- *Learn:* a **custom provider** binds a token to an implementation. `{ provide: OTP_CHANNEL, useClass: SparrowOtpChannel }` says "whoever asks for `OTP_CHANNEL` gets a `SparrowOtpChannel`". TypeScript interfaces disappear at runtime, so the token is a `Symbol`. → [NestJS custom providers](https://docs.nestjs.com/fundamentals/custom-providers)
- *Do:* find the token in [otp-channel.ts](../../apps/api/src/modules/auth/otp-channel.ts), the binding in [auth.module.ts](../../apps/api/src/modules/auth/auth.module.ts#L64) and the injection in [otp.service.ts](../../apps/api/src/modules/auth/otp.service.ts#L90).
- *Check:* one sentence on what Nest does with these three lines at boot.

**2. Write the development channel**
- *Learn:* implementing an interface means matching its shape: `verifiedVia` and `send(phone, text)`.
- *Do:* create `apps/api/src/modules/auth/console-otp.channel.ts`:

  ```ts
  import { Logger } from '@nestjs/common';
  import type { OtpChannel } from './otp-channel.js';

  export class ConsoleOtpChannel implements OtpChannel {
    readonly verifiedVia = 'sms' as const;
    private readonly logger = new Logger('ConsoleOtpChannel');

    async send(phone: string, text: string): Promise<void> {
      this.logger.warn(`DEVELOPMENT ONLY, not sent. SMS to ${phone}: ${text}`);
    }
  }
  ```

**3. Choose the implementation from config, and fail closed**
- *Learn:* `useFactory` lets you pick an implementation at boot with injected dependencies. "Fail closed" means a dangerous development switch makes production refuse to start rather than silently run.
- *Do:* in `auth.module.ts`, import `ConsoleOtpChannel` from `./console-otp.channel.js` and the type `OtpChannel` from `./otp-channel.js` (`ConfigService` and `SparrowOtpChannel` are already imported), then replace the `OTP_CHANNEL` provider:

  ```ts
  {
    provide: OTP_CHANNEL,
    inject: [ConfigService],
    useFactory: (config: ConfigService): OtpChannel => {
      if (config.get<string>('OTP_CHANNEL') !== 'console') return new SparrowOtpChannel(config);
      if (config.get<string>('NODE_ENV') === 'production')
        throw new Error('OTP_CHANNEL=console must never run in production');
      return new ConsoleOtpChannel();
    },
  },
  ```

**4. Sign in as a customer**
- *Do:* add `OTP_CHANNEL=console` to `apps/api/.env`, restart, and sign in on the web portal with `9800000001`, reading the code from the API log.
- *Check:* the dashboard greets "Local Customer".

**5. Prove the guard**
- *Do:* start once with `NODE_ENV=production` and `OTP_CHANNEL=console`.
- *Check:* boot fails with your message.

**Done when**
- [ ] Customer sign-in works locally
- [ ] Production + console refuses to boot
- [ ] Both predictions answered

<details><summary>Senior's notes</summary>

- Only `HMAC(secret, [phone, generation, salt, code])` is stored, so the code cannot be recovered from the database. That is deliberate: a database leak must not leak live codes.
- The token is the seam that makes this ticket a 20-line change. Without it you would edit `OtpService` itself, the most security-sensitive file in the API.
- `verifiedVia: 'sms'` is a lie in development, and acceptable only because production cannot reach this code path. Keep this on your branch, or get it reviewed before it goes anywhere near `main`.
- Family invitations use `SparrowSmsService` directly, not this channel. Locally their SMS "fails", but the invitation is still stored and visible in the recipient's inbox, by design.

</details>

**Go deeper:** the hexagonal (ports and adapters) idea behind this seam: the port is `OtpChannel`, and the adapters are Sparrow and the console.
