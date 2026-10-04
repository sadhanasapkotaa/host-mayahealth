"use client";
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
    if (!value.trim()) return "Enter your phone number.";
    if (!validatePhone(value)) return "Enter a valid 10-digit mobile number.";
  }
  if (name === "password") {
    if (!value) return "Enter your password.";
  }
  return undefined;
}

function getErrorMessage(err: unknown): string {
  if (err instanceof TypeError) {
    return "Unable to connect. Check your internet connection and try again.";
  }
  const status = (err as { status?: number } | undefined)?.status;
  if (status === 401) return "Incorrect phone number or password.";
  if (status === 404) return "No account found with that phone number.";
  if (status === 422) return "Some of the details you entered aren't valid.";
  if (status && status >= 500)
    return "Something went wrong on our end. Please try again shortly.";
  if (err instanceof Error && err.message) return err.message;
  return "Unable to continue. Please try again.";
}

export default function AuthForm() {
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
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
          <Spinner className="size-8" />
          <p className="text-sm text-muted-foreground">Signing you in…</p>
        </div>
      )}
      <div className="w-full max-w-md">
        <Link href="/" className="mb-12 flex items-center gap-3">
          <BrandLogo />
        </Link>
        <div className="panel p-7 sm:p-10">
          <p className="eyebrow">Welcome back</p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight">Sign in</h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Access your secure health space.
          </p>
          <form
            onSubmit={submit}
            noValidate
            className="mt-8 flex flex-col gap-5"
          >
            <label className="flex flex-col gap-2 text-sm font-medium">
              Phone number
              <input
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
              {errors.phoneNumber && (
                <span
                  id="phoneNumber-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.phoneNumber}
                </span>
              )}
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              Password
              <input
                name="password"
                type="password"
                className="field"
                placeholder="Enter your password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                aria-describedby={
                  errors.password ? "password-error" : undefined
                }
                onBlur={(e) => handleBlur("password", e.target.value)}
                onChange={() => clearFieldError("password")}
              />
              {errors.password && (
                <span
                  id="password-error"
                  role="alert"
                  className="text-xs text-destructive"
                >
                  {errors.password}
                </span>
              )}
            </label>
            {errors.form && (
              <p role="alert" className="text-sm text-destructive">
                {errors.form}
              </p>
            )}
            <button disabled={loading} className="button-primary w-full">
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner className="size-4" data-icon="inline-start" />
                  Signing in…
                </span>
              ) : (
                "Sign in"
              )}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
