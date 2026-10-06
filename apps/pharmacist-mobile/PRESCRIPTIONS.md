# Prescription workflow setup

- Development demos skip OTP after consent and open the enrollment form. Create Maya ID saves a member with optional enrollment vitals, then continues to services. Set EXPO_PUBLIC_DEMO_SKIP_OTP=false and restart Metro to disable the skip. Release builds never enable it; phones remain unverified.
- The staff-only POST /members/demo-enroll endpoint requires DEMO_ENROLLMENT_ENABLED=true in apps/api env and rejects production. Local demo env is enabled; .env.example defaults to disabled. It saves name, phone, Maya ID, consent time and enrollment vitals in the member record. No password is displayed or issued; customer login setup is deferred.
- Enrollment readings: systolic/diastolic in mmHg, pulse in bpm, random blood sugar in mg/dL, weight in kg and oxygen saturation in percent. Leave unmeasured fields blank. Blood pressure requires both readings if provided. Values are recorded without clinical interpretation. Existing records need no backfill.

- Upload prescription image works with Expo Go, development builds and web. Select one synthetic image; it is resized and converted to JPEG before binary multipart upload. Imported images should already be cropped and readable.
- Camera scanning requires an Android/iOS development build. Expo Go skips the native scanner import. Do not commit generated native directories unless the project adopts that workflow.
- Run the API with extraction enabled and synthetic-only configuration from its own env file.
- Configure EXPO_PUBLIC_API_BASE_URL. No Gemini keys in client env.
- Use only synthetic prescriptions. Operator attestation cannot detect mistakenly photographed patient information.
- If deployment/device streaming fails, set EXPO_PUBLIC_PRESCRIPTION_STREAMING=false before the next upload; JSON mode uses the same endpoint and never retries the image automatically.
- Review or reject every line, explain red warnings, then Finish prescription review. This extraction flow creates no purchase and does not require dispensing quantities.
- Manual fallback requires an explicit reason. New scan/retry never automatically submits medication.
- Native compatibility, temporary-file cleanup, permission handling, zoom, multipart and streamed responses need physical Android/iOS verification.
- Scanner return time is currently available; actual shutter timestamp is not. Do not report the fallback or API timing as shutter-to-form p95.

## Compact review

- Read the medicine summaries against View photo. Each medicine needs its own Confirm action; there is no bulk confirmation.
- Medicine review does not require dispensing quantity. The extraction-only flow finishes without billing or purchase creation. Other absent optional fields are hidden from the summary and available under Details.
- Edit initially shows name, dose or strength as written, and when to take; More details exposes form, dose, duration and written quantity. Safety warnings expand the full editor. Edit opens one medicine in a keyboard-aware sheet. Save edits resets confirmation; Cancel preserves the existing values. Catalog alternatives and rejection are inside the editor.
- Controlled or implausible lines require Verify and confirm, a reason, and safety acknowledgement. Newly returned safety flags revoke confirmation.
- Finish prescription review stays below the scrolling view. It requires completed extraction and every extracted line reviewed. It saves an encrypted review audit through POST /health/prescriptions/:requestId/review. Retries return the first saved review; no purchase is created.
- Enter manually reveals the required fallback reason. Replace image keeps the current review when image selection is canceled.
- Device acceptance remains pending: four complete lines should need four confirmation taps plus Finish; verify review without quantities, canceled edits, red flags, streaming during editing, large text, keyboard and photo zoom on iPhone and Android.
- Compare review time using identical synthetic samples: measure extraction completion to Finish, plus taps and field edits. Record extraction latency separately; no review-speed improvement has been measured yet.

## Android emulator demo

1. Drag a synthetic JPEG onto the Android emulator, then select it with Upload prescription image.
2. Set `EXPO_PUBLIC_API_BASE_URL=http://10.0.2.2:3001` for an API running on the host at port 3001. Restart Metro after changing env.
3. Gallery upload needs no development build. Emulator camera availability depends on AVD camera configuration; a physical device is needed to evaluate actual prescription capture quality.

## Local Android development build

Requires Android Studio SDK and JDK, with the emulator running. From `apps/pharmacist-mobile`:

```powershell
pnpm exec expo install expo-dev-client
pnpm exec expo run:android --port 8081
```

The first run generates native Android files and builds/installs the app. Open the installed pharmacist app instead of Expo Go. On subsequent sessions:

```powershell
pnpm exec expo start --dev-client --port 8081
```

Rebuild after native dependency or plugin changes. Native build and device behavior remain unverified.

- Next phase, deferred: replace enrollment pricing with total price only. Enrollment vital-sign form is implemented; physical-device and end-to-end persistence verification remain pending.
