# Android tester APKs

Both Expo apps have an EAS `preview` profile that produces a standalone, signed APK. Testers install it using the EAS build download link; no Expo Go or development server is needed. Each app is a separate EAS project and has a separate Android package, so both can be installed on the same phone.

## One-time setup

Use Node 22.23.3, pnpm 10.13.1, and EAS CLI 24.12.1 or newer. Install EAS CLI if needed:

```sh
npm install --global eas-cli
eas login
```

Run the following from **each** app directory (`apps/mobile` and `apps/pharmacist-mobile`):

```sh
eas init
```

Select the intended Expo account or organization and create or link a separate project for each app. Project IDs and ownership are intentionally left unset until this step. These apps use dynamic `app.config.ts` files: if EAS cannot write the configuration automatically, add the returned `extra.eas.projectId` and `owner` to that app's `app.json`. The dynamic config already preserves these fields. Do not reuse a project ID between apps.

Create this variable in each project's EAS **preview** environment, replacing the example with your actual reachable HTTPS backend base URL:

```sh
eas env:create --environment preview --name EXPO_PUBLIC_API_BASE_URL --value https://YOUR-STAGING-API-HOST --visibility plaintext
```

The API URL is embedded in the APK and is public. Backend credentials must stay on the server. Both apps use `EXPO_PUBLIC_API_BASE_URL`; the customer app still accepts the legacy `EXPO_PUBLIC_API_URL` as a fallback. Set only the canonical variable for new builds. Local `.env` files are ignored by Git and are not a substitute for configuring EAS environment variables.

Configure the backend before building: without an explicit URL a standalone app falls back to localhost and cannot reach your backend. Use test accounts and test data. Pharmacist demo OTP bypass is disabled in release builds; testers need working authentication.

## Build and share

From the repository root, build either app:

```sh
pnpm --filter mobile build:apk
pnpm --filter pharmacist-mobile build:apk
```

Or run this inside either app directory:

```sh
eas build --platform android --profile preview
```

On the first build, allow EAS to generate an Android signing keystore when prompted. Reuse the same signing credentials for later builds so testers can install updates over the previous version. The package names are `com.mayahealth.mobile` and `com.mayahealth.pharmacist`; choose different identifiers before the first build if your organization requires them.

After the build succeeds, share its EAS installation link with testers. Android may ask them to allow installation from their browser. API URL changes require a new build; EAS Update is not configured.

## Check the installed APKs

- Install both apps on the same Android phone and launch them without a development server.
- Verify login, backend requests, and each app's prescription/photo/scanner flow using test data.
- Install a subsequent signed APK over the first build and verify it updates successfully.

The existing `build` scripts still export the web app. Use `build:apk` for Android tester releases. iOS distribution and Play Store bundles are outside this setup.

References: [APK builds](https://docs.expo.dev/build-reference/apk/), [EAS monorepos](https://docs.expo.dev/build-reference/build-with-monorepos/), [EAS environment variables](https://docs.expo.dev/eas/environment-variables/).
