# API

NestJS, port 3001. Customer auth: phone + password, SMS for register/setup/reset: [SMS setup + contract](docs/customer-sms-otp.md). Delivery: [docs/delivery.md](docs/delivery.md).

```sh
pnpm setup      # repo root; fill apps/api/.env (3 JWT secrets required)
pnpm dev        # starts MongoDB via Docker Compose, then API in watch mode
pnpm start:prod
```

MongoDB keeps running after Ctrl+C. Docker failure = API not started. Redis, frontends separate.

## Tests

```sh
pnpm test
pnpm test:cov
```
