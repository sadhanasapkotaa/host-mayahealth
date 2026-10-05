"use client";
import { PasswordInput } from "@/components/ui/password-input";
import { LocalizedValue, useLanguage } from "@/components/language/language-provider";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { saveSession } from "@/lib/auth/session";
import { validatePhone } from "@/lib/validations/auth";
import type { Session } from "@/types";
import { BrandLogo } from "@/components/brand-logo";
import { Spinner } from "@/components/ui/spinner";

type FieldErrors = {
  phoneNumber?: string;
  password?: string;
  form?: string;
};

function validateField(
  name: "phoneNumber" | "password",
  value: string,
): string | undefined {
  if (name === "phoneNumber") {
    if (!value.trim()) return "web-auth-form:enter_your_phone_number_fe2078";
    if (!validatePhone(value)) return "web-auth-form:enter_a_valid_10_digit_mobile_number_ad201a";
  }
  if (name === "password") {
    if (!value) return "web-auth-form:enter_your_password_46affb";
  }
  return undefined;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof TypeError) {
    return "web-auth-form:unable_to_connect_check_your_internet_connection_and_try_again_0d9f1a";
  }
  const status = (err as { status?: number } | undefined)?.status;
  if (status === 401) return "web-auth-form:incorrect_phone_number_or_password_965268";
  if (status === 404) return "web-auth-form:no_account_found_with_that_phone_number_ea51e5";
  if (status === 422) return "web-auth-form:some_of_the_details_you_entered_aren_t_valid_ae94c9";
  if (status && status >= 500)
    return "web-auth-form:something_went_wrong_on_our_end_please_try_again_shortly_ddee7e";
  if (err instanceof Error && err.message) return err.message;
  return "web-auth-form:unable_to_continue_please_try_again_4c775d";
}

export default function AuthForm() {
  const { localize, language, setLanguage } = useLanguage();
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  function handleBlur(name: "phoneNumber" | "password", value: string) {
    const message = validateField(name, value);
    setErrors((prev) => ({ ...prev, [name]: message }));
  }

  function clearFieldError(name: keyof FieldErrors) {
    setErrors((prev) => (prev[name] ? { ...prev, [name]: undefined } : prev));
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const phoneNumber = String(form.get("phoneNumber") ?? "");
    const password = String(form.get("password") ?? "");

    const nextErrors: FieldErrors = {
      phoneNumber: validateField("phoneNumber", phoneNumber),
      password: validateField("password", password),
    };
    if (nextErrors.phoneNumber || nextErrors.password) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      const session = await api<Session>("/auth/login", {
        method: "POST",
        body: JSON.stringify({ phoneNumber, password }),
      });
      saveSession(session);
      router.push("/dashboard");
    } catch (e) {
      setErrors({ form: getErrorMessage(e) });
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-5 py-10">
      <LocalizedValue value={loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
          <Spinner className="size-8" />
          <p className="text-sm text-muted-foreground"><LocalizedValue value="web-auth-form:signing_you_in_10d063" /></p>
        </div>
      )} />
      <div className="w-full max-w-md">
        <div className="mb-12 flex flex-wrap items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-3">
          <BrandLogo />
        </Link>
        <div className="language-toggle" role="group" aria-label={localize("common:appLanguage")}>
          <button type="button" onClick={() => setLanguage("en")} aria-pressed={language === "en"}><LocalizedValue value="common:englishShort" /></button>
          <button type="button" onClick={() => setLanguage("ne")} aria-pressed={language === "ne"}><LocalizedValue value="common:nepali" /></button>
        </div>
        </div>
        <div className="panel p-7 sm:p-10">
          <p className="eyebrow"><LocalizedValue value="web-auth-form:welcome_back_b80783" /></p>
          <h1 className="mt-3 font-sans text-4xl tracking-tight"><LocalizedValue value="web-auth-form:sign_in_ada2e9" /></h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="web-auth-form:access_your_secure_health_space_a65c21" /></p>
          <form
            onSubmit={submit}
            noValidate
            className="mt-8 flex flex-col gap-5"
          >
            <label className="flex flex-col gap-2 text-sm font-medium">
              <LocalizedValue value="web-auth-form:phone_number_8961d3" /><input
                name="phoneNumber"
                type="tel"
                inputMode="numeric"
                className="field"
                placeholder="98XXXXXXXX"
                autoComplete="tel"
                aria-invalid={Boolean(errors.phoneNumber)}
                aria-describedby={
                  errors.phoneNumber ? "phoneNumber-error" : undefined
                }
                onBlur={(e) => handleBlur("phoneNumber", e.target.value)}
                onChange={() => clearFieldError("phoneNumber")}
              />
              <LocalizedValue value={errors.phoneNumber && (
                <span
                  id="phoneNumber-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  <LocalizedValue value={errors.phoneNumber} />
                </span>
              )} />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              <LocalizedValue value="web-auth-form:password_8be3c9" /><PasswordInput
                name="password"
                className="field"
                placeholder={localize("web-auth-form:enter_your_password_137816")}
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                onBlur={(e) => handleBlur("password", e.target.value)}
                onChange={() => clearFieldError("password")}
              />
              <LocalizedValue value={errors.password && (
                <span
                  id="password-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  <LocalizedValue value={errors.password} />
                </span>
              )} />
            </label>
            <LocalizedValue value={errors.form && (
              <p role="alert" className="text-sm text-destructive">
                <LocalizedValue value={errors.form} />
              </p>
            )} />
            <button disabled={loading} className="button-primary w-full">
              <LocalizedValue value={loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner className="size-4" data-icon="inline-start" />
                  <LocalizedValue value="web-auth-form:signing_in_c66b2a" /></span>
              ) : (
                "web-auth-form:sign_in_ada2e9"
              )} />
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
