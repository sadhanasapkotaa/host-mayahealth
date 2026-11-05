# Android tester APKs

Both Expo apps have an EAS `preview` profile → standalone signed APK. Separate EAS project and package per app (`com.mayahealth.mobile`, `com.mayahealth.pharmacist`), installable side by side.

## One-time setup

Node 22.23.3, pnpm 10.13.1, EAS CLI >= 24.12.1.

```sh
npm install --global eas-cli && eas login
```

In **each** app dir (`apps/mobile`, `apps/pharmacist-mobile`):

```sh
eas init   # separate project per app, never share project IDs
```

Project ID/owner are unset until this step. If EAS can't write the dynamic `app.config.ts`, add `extra.eas.projectId` and `owner` to that app's `app.json`.

Set API URL in each project's EAS `preview` environment:

```sh
eas env:create --environment preview --name EXPO_PUBLIC_API_BASE_URL --value https://YOUR-STAGING-API-HOST --visibility plaintext
```

- Required, no fallback: build fails without it. Value is public (embedded in APK); secrets stay on server.
- Local `.env` is not used by EAS.
- Pharmacist demo OTP bypass is off in release builds. Use test accounts/data.

## Build

```sh
pnpm --filter mobile build:apk
pnpm --filter pharmacist-mobile build:apk
# or in an app dir: eas build --platform android --profile preview
```

- First build: let EAS generate the keystore; reuse it so updates install over old builds.
- Share the EAS install link with testers.
- URL change = new build. No EAS Update. Root `build` scripts export web; use `build:apk`.
- iOS and Play Store out of scope.

## Check

- Both apps launch without dev server.
- Login, backend calls, prescription/photo/scanner flows work.
- Newer signed APK installs over the old one.
