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
- URL change = new build. JavaScript and asset changes can use EAS Update when the installed build has the matching update configuration. Root `build` scripts export web; use `build:apk` for a local APK build.
- iOS and Play Store out of scope.

## Automatic builds from GitHub

`.github/workflows/eas-build.yml` submits an Android APK build for each app on every push to a branch. Pushes to `main` also publish compatible Android OTA updates to the `preview` channel. The workflow submits app builds to EAS in parallel; find their status and install links in the Expo dashboard.

Before the first push, add a GitHub Actions repository secret named `EXPO_TOKEN` containing an Expo access token. Create the token in your Expo account, then add it under **GitHub repository → Settings → Secrets and variables → Actions**. The workflow can also be started manually from the Actions tab.

Each push submits two EAS builds and uses the account's build quota. This creates new APKs; testers still need to install them. On `main`, compatible JavaScript and asset changes also reach existing installs through EAS Update. The apps check for updates at startup and ask before downloading and restarting. Native changes still require a new APK.

## Check

- Both apps launch without dev server.
- Login, backend calls, prescription/photo/scanner flows work.
- Newer signed APK installs over the old one.
