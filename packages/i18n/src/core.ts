import { createInstance, type i18n } from "i18next";
import ICU from "i18next-icu";
import { catalogs, type MessageKey } from "./catalogs";

export type AppLanguage = "en" | "ne";
export type MessageValues = Record<
  string,
  string | number | boolean | null | undefined
>;
export type EncodedMessage = string & { readonly __message: unique symbol };
export type { MessageKey } from "./catalogs";

export function isLanguage(value: unknown): value is AppLanguage {
  return value === "en" || value === "ne";
}

export function resolveLanguage(saved: unknown, device?: string): AppLanguage {
  if (isLanguage(saved)) return saved;
  return device?.toLowerCase().split(/[-_]/)[0] === "ne" ? "ne" : "en";
}

export function errorKey(value: string): string {
  const known: Record<string, MessageKey> = {
    "Invalid staff credentials": "common:invalidCredentials",
    "Invalid phone number or password": "common:invalidCredentials",
    "Invalid refresh token": "common:sessionExpired",
    "Invalid staff token": "common:sessionExpired",
    "Current password is incorrect": "common:password_current_incorrect",
    "Use at least 12 characters and no more than 72 UTF-8 bytes.":
      "common:password_rule",
    "Password verification expired or already used. Please verify your phone again.":
      "common:password_action_expired",
    Unauthorized: "common:sessionExpired",
    "Enter a valid Nepal mobile number": "common:otp_invalid_phone",
    "Enter your full name": "common:otp_invalid_name",
    "Enter the 6-digit code": "common:otp_invalid_format",
    "Invalid or expired code. Please request a new code if needed.":
      "common:otp_invalid_code",
    "Too many login attempts. Please try again later.":
      "common:password_login_limit",
    "Too many code requests. Please try again later.": "common:otp_rate_limit",
    "Unable to send a code. Please try again later.": "common:otp_send_error",
    "SMS is temporarily unavailable. Please try again later.":
      "common:otp_unavailable",
    "Verification is temporarily unavailable. Please try again later.":
      "common:otp_unavailable",
    "Unable to continue with this account.": "common:otp_account_error",
    "Use SMS verification to continue.": "common:otp_description",
  };
  return known[value] ?? value;
}

// message descriptors keep state and native alerts independent of the current locale.
export function message(
  key: MessageKey,
  values: MessageValues,
): EncodedMessage {
  return `@message:${JSON.stringify({ key, values })}` as EncodedMessage;
}

export function createI18n(language: AppLanguage) {
  const instance = createInstance();
  instance.use(new ICU({ parseLngForICU: (lng) => `${lng}-NP-u-nu-latn` }));
  void instance.init({
    lng: language,
    fallbackLng: "en",
    supportedLngs: ["en", "ne"],
    resources: catalogs,
    ns: Object.keys(catalogs.en),
    defaultNS: "common",
    initAsync: false,
    interpolation: { escapeValue: false },
  });
  return instance;
}

export function localize(instance: i18n, value: string): string {
  if (value.startsWith("@message:")) {
    try {
      const { key, values } = JSON.parse(value.slice(9)) as {
        key: MessageKey;
        values: MessageValues;
      };
      const localized = Object.fromEntries(
        Object.entries(values).map(([key, value]) => [
          key,
          typeof value === "string" ? localize(instance, value) : value,
        ]),
      );
      return String(instance.t(key, localized));
    } catch {
      return value;
    }
  }
  const [ns, key] = value.split(":");
  if (
    ns in catalogs.en &&
    Object.hasOwn(catalogs.en[ns as keyof typeof catalogs.en], key ?? "")
  )
    return String(instance.t(value));
  return value;
}

export function createTranslator(language: AppLanguage) {
  const instance = createI18n(language);
  return (value: string) => localize(instance, value);
}

// clinical quantities and identifiers must retain latin digits in either language.
export function formatNumber(
  value: number,
  language: AppLanguage,
  options: Intl.NumberFormatOptions = {},
) {
  return new Intl.NumberFormat(`${language}-NP-u-nu-latn`, {
    ...options,
    numberingSystem: "latn",
  }).format(value);
}

export function formatDate(
  value: Date | string,
  language: AppLanguage,
  options: Intl.DateTimeFormatOptions = {},
) {
  return new Intl.DateTimeFormat(`${language}-NP-u-ca-gregory-nu-latn`, {
    ...options,
    calendar: "gregory",
    numberingSystem: "latn",
  }).format(new Date(value));
}
