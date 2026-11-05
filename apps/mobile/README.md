# Customer mobile

Expo app, Metro port 8082.

```sh
pnpm setup   # repo root; then set EXPO_PUBLIC_API_BASE_URL in .env (see root README)
pnpm dev
```

## Sign-in

Phone + password. SMS verification for registration, first password setup, reset. Settings password change needs current password, signs out all devices. Needs API Sparrow env: [SMS setup](../api/docs/customer-sms-otp.md). Family invites deferred (WhatsApp consent flow).

## Android APK

[docs/eas-apk.md](../../docs/eas-apk.md)
