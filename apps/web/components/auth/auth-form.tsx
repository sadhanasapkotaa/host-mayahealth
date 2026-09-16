"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { saveSession } from "@/lib/auth/session";
import { validatePhone, validatePassword } from "@/lib/validations/auth";
import type { Session } from "@/types";
import { Spinner } from "@/components/ui/spinner";

type FieldErrors = {
  fullName?: string;
  phoneNumber?: string;
  password?: string;
  form?: string;
};

function validateField(
  name: "fullName" | "phoneNumber" | "password",
  value: string,
  mode: "login" | "register",
): string | undefined {
  if (name === "fullName") {
    if (mode === "register" && !value.trim()) return "Enter your full name.";
    if (mode === "register" && value.trim().length < 2)
      return "Full name must be at least 2 characters.";
  }
  if (name === "phoneNumber") {
    if (!value.trim()) return "Enter your phone number.";
    if (!validatePhone(value)) return "Enter a valid 10-digit mobile number.";
  }
  if (name === "password") {
    if (!value) return "Enter your password.";
    if (!validatePassword(value))
      return "Password must be at least 8 characters.";
  }
  return undefined;
}

function getErrorMessage(err: unknown, mode: "login" | "register"): string {
  if (err instanceof TypeError) {
    return "Unable to connect. Check your internet connection and try again.";
  }
  const status = (err as { status?: number } | undefined)?.status;
  if (status === 401) return "Incorrect phone number or password.";
  if (status === 404 && mode === "login")
    return "No account found with that phone number.";
  if (status === 409 && mode === "register")
    return "An account with this phone number already exists.";
  if (status === 422) return "Some of the details you entered aren't valid.";
  if (status && status >= 500)
    return "Something went wrong on our end. Please try again shortly.";
  if (err instanceof Error && err.message) return err.message;
  return "Unable to continue. Please try again.";
}

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [errors, setErrors] = useState<FieldErrors>({});
  const [loading, setLoading] = useState(false);

  function handleBlur(
    name: "fullName" | "phoneNumber" | "password",
    value: string,
  ) {
    const message = validateField(name, value, mode);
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
    const fullName = String(form.get("fullName") ?? "");

    const nextErrors: FieldErrors = {
      phoneNumber: validateField("phoneNumber", phoneNumber, mode),
      password: validateField("password", password, mode),
      fullName:
        mode === "register"
          ? validateField("fullName", fullName, mode)
          : undefined,
    };
    if (nextErrors.phoneNumber || nextErrors.password || nextErrors.fullName) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});
    setLoading(true);
    try {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ phoneNumber, password, fullName }),
        });
        router.push("/login?registered=1");
      } else {
        const session = await api<Session>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ phoneNumber, password }),
        });
        saveSession(session);
        router.push("/dashboard");
      }
    } catch (e) {
      setErrors({ form: getErrorMessage(e, mode) });
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-5 py-10">
      {loading && (
        <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-background/80 backdrop-blur-sm">
          <Spinner className="size-8" />
          <p className="text-sm text-muted-foreground">
            {mode === "login" ? "Signing you in…" : "Creating your account…"}
          </p>
        </div>
      )}
      <div className="w-full max-w-md">
        <Link href="/" className="mb-12 flex items-center gap-3">
          <span className="brand-mark" aria-hidden="true">
            <span />
          </span>
          <span className="font-serif text-xl font-semibold">MayaHealth</span>
        </Link>
        <div className="panel p-7 sm:p-10">
          <p className="eyebrow">
            {mode === "login" ? "Welcome back" : "Start your care journey"}
          </p>
          <h1 className="mt-3 font-serif text-4xl tracking-tight">
            {mode === "login" ? "Sign in" : "Create your account"}
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            {mode === "login"
              ? "Access your secure health space."
              : "A private, thoughtful home for your health information."}
          </p>
          <form
            onSubmit={submit}
            noValidate
            className="mt-8 flex flex-col gap-5"
          >
            {mode === "register" && (
              <label className="flex flex-col gap-2 text-sm font-medium">
                Full name
                <input
                  name="fullName"
                  className="field"
                  placeholder="Alex Morgan"
                  autoComplete="name"
                  aria-invalid={Boolean(errors.fullName)}
                  aria-describedby={
                    errors.fullName ? "fullName-error" : undefined
                  }
                  onBlur={(e) => handleBlur("fullName", e.target.value)}
                  onChange={() => clearFieldError("fullName")}
                />
                {errors.fullName && (
                  <span
                    id="fullName-error"
                    role="alert"
                    className="text-xs text-destructive"
                  >
                    {errors.fullName}
                  </span>
                )}
              </label>
            )}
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
                placeholder="8+ characters"
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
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
                  {mode === "login" ? "Signing in…" : "Creating account…"}
                </span>
              ) : mode === "login" ? (
                "Sign in"
              ) : (
                "Create account"
              )}
            </button>
          </form>
          <p className="mt-7 text-center text-sm text-muted-foreground">
            {mode === "login"
              ? "New to MayaHealth?"
              : "Already have an account?"}{" "}
            <Link
              className="font-semibold text-primary"
              href={mode === "login" ? "/register" : "/login"}
            >
              {mode === "login" ? "Create an account" : "Sign in"}
            </Link>
          </p>
        </div>
      </div>
    </main>
  );
}
