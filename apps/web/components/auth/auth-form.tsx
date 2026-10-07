"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { normalizePhone } from "@mayahealth/types/phone";
import { validNewPassword } from "@mayahealth/types/password";
import { message } from "@mayahealth/i18n/core";
import type {
  OtpPurpose,
  OtpRequestResponse,
  PasswordActionResponse,
  Session,
} from "@mayahealth/types/customer";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import { api, ApiRequestError, tokenStore } from "@/lib/api/client";
import { saveSession } from "@/lib/auth/session";
import { BrandLogo } from "@/components/brand-logo";
import { Spinner } from "@/components/ui/spinner";

type Mode = "login" | OtpPurpose;
const titles = {
  login: "common:customer_login",
  register: "common:customer_register",
  password_setup: "common:customer_setup",
  password_reset: "common:customer_reset",
} as const;

export default function AuthForm() {
  const { localize, language, setLanguage } = useLanguage();
  const router = useRouter();
  const [mode, setMode] = useState<Mode>("login");
  const [step, setStep] = useState<"details" | "otp" | "password">("details");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [grant, setGrant] = useState<PasswordActionResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const expired = step !== "details" && now >= expiresAt;

  function changeMode(next: Mode) {
    setMode(next);
    setStep("details");
    setOtp("");
    setPassword("");
    setConfirmation("");
    setGrant(null);
    setError("");
    setNotice("");
    setShowPassword(false);
  }
  function showError(cause: unknown) {
    if (cause instanceof ApiRequestError && cause.retryAfter) {
      setResendAt(Date.now() + cause.retryAfter * 1000);
      setNow(Date.now());
    }
    if (
      step === "password" &&
      cause instanceof ApiRequestError &&
      cause.status === 401
    ) {
      setGrant(null);
      setStep("details");
      setPassword("");
      setConfirmation("");
    }
    setError(
      cause instanceof Error && !(cause instanceof TypeError)
        ? cause.message
        : "common:otp_connection_error",
    );
  }
  async function sendCode() {
    if (loading || remaining > 0 || mode === "login") return;
    const phone = normalizePhone(phoneNumber);
    if (!phone) {
      setError("common:otp_invalid_phone");
      return;
    }
    if (
      mode === "register" &&
      (!fullName.trim() || fullName.trim().length > 120)
    ) {
      setError("common:otp_invalid_name");
      return;
    }
    setLoading(true);
    setError("");
    setNow(Date.now());
    setResendAt(Date.now() + 60000);
    if (step === "otp") setExpiresAt(0);
    try {
      const result = await api<OtpRequestResponse>("/auth/otp/request", {
        method: "POST",
        body: JSON.stringify({
          phoneNumber: phone,
          purpose: mode,
          ...(mode === "register" ? { fullName: fullName.trim() } : {}),
        }),
      });
      setPhoneNumber(phone);
      setStep("otp");
      setOtp("");
      setExpiresAt(Date.now() + result.expiresIn * 1000);
      setResendAt(Date.now() + result.retryAfter * 1000);
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    if (mode !== "login" && step === "details") {
      await sendCode();
      return;
    }
    if (mode === "login" && (!normalizePhone(phoneNumber) || !password)) {
      setError("common:invalidCredentials");
      return;
    }
    if (mode !== "login" && expired) {
      setError(
        step === "otp"
          ? "common:otp_expired"
          : "common:password_action_expired",
      );
      return;
    }
    if (step === "otp" && !/^\d{6}$/.test(otp)) {
      setError("common:otp_invalid_format");
      return;
    }
    if (
      step === "password" &&
      (!validNewPassword(password) || password !== confirmation)
    ) {
      setError(
        password !== confirmation
          ? "common:password_mismatch"
          : "common:password_rule",
      );
      return;
    }
    setLoading(true);
    setError("");
    try {
      if (step === "otp" && mode !== "login") {
        const result = await api<PasswordActionResponse>("/auth/otp/verify", {
          method: "POST",
          body: JSON.stringify({ phoneNumber, otp, purpose: mode }),
        });
        setGrant(result);
        setExpiresAt(Date.now() + result.expiresIn * 1000);
        setStep("password");
        setOtp("");
      } else {
        const path =
          mode === "login"
            ? "/auth/login"
            : mode === "register"
              ? "/auth/register"
              : mode === "password_setup"
                ? "/auth/password/setup"
                : "/auth/password/reset";
        const payload =
          mode === "login"
            ? { phoneNumber: normalizePhone(phoneNumber), password }
            : { actionToken: grant?.actionToken, password };
        const result = await api<Session | { success: boolean }>(path, {
          method: "POST",
          body: JSON.stringify(payload),
        });
        if ("accessToken" in result) {
          saveSession(result);
          router.push("/dashboard");
        } else {
          tokenStore.clear();
          sessionStorage.removeItem("maya_member");
          changeMode("login");
          setNotice("common:password_reset_success");
        }
      }
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }
  const passwordFields = mode === "login" || step === "password";
  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-12 flex flex-wrap items-center justify-between gap-4">
          <Link href="/">
            <BrandLogo />
          </Link>
          <div
            className="language-toggle"
            role="group"
            aria-label={localize("common:appLanguage")}
          >
            <button
              type="button"
              onClick={() => setLanguage("en")}
              aria-pressed={language === "en"}
            >
              <LocalizedValue value="common:englishShort" />
            </button>
            <button
              type="button"
              onClick={() => setLanguage("ne")}
              aria-pressed={language === "ne"}
            >
              <LocalizedValue value="common:nepali" />
            </button>
          </div>
        </div>
        <div className="panel p-7 sm:p-10">
          <h1 className="font-sans text-4xl tracking-tight">
            <LocalizedValue
              value={
                step === "password"
                  ? "common:customer_set_password"
                  : titles[mode]
              }
            />
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <LocalizedValue
              value={
                mode === "login"
                  ? "common:customer_login_help"
                  : step === "password"
                    ? "common:password_rule"
                    : "common:customer_verify_help"
              }
            />
          </p>
          {notice && (
            <p role="status" className="mt-4 text-sm">
              <LocalizedValue value={notice} />
            </p>
          )}
          <form
            onSubmit={submit}
            noValidate
            className="mt-8 flex flex-col gap-5"
            aria-busy={loading}
          >
            {step === "details" && (
              <>
                {mode === "register" && (
                  <label className="flex flex-col gap-2 text-sm font-medium">
                    <LocalizedValue value="common:otp_name" />
                    <input
                      name="fullName"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      maxLength={120}
                      autoComplete="name"
                      className="field"
                      disabled={loading}
                    />
                  </label>
                )}
                <label className="flex flex-col gap-2 text-sm font-medium">
                  <LocalizedValue value="common:otp_phone" />
                  <input
                    name="phoneNumber"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="98XXXXXXXX"
                    maxLength={20}
                    autoComplete={mode === "login" ? "username" : "tel"}
                    className="field"
                    disabled={loading}
                  />
                </label>
              </>
            )}
            {step === "otp" && (
              <>
                <p role="status" className="text-sm">
                  <LocalizedValue value="common:otp_check_sms" /> {phoneNumber}
                </p>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  <LocalizedValue value="common:otp_code" />
                  <input
                    name="otp"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                    className="field tracking-widest"
                    disabled={loading || expired}
                    autoFocus
                  />
                </label>
              </>
            )}
            {passwordFields && (
              <>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  <LocalizedValue value="common:customer_password" />
                  <input
                    name="password"
                    type={showPassword ? "text" : "password"}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    autoComplete={
                      mode === "login" ? "current-password" : "new-password"
                    }
                    className="field"
                    disabled={loading || (step === "password" && expired)}
                  />
                </label>
                {step === "password" && (
                  <label className="flex flex-col gap-2 text-sm font-medium">
                    <LocalizedValue value="common:password_confirm" />
                    <input
                      name="confirmPassword"
                      type={showPassword ? "text" : "password"}
                      value={confirmation}
                      onChange={(e) => setConfirmation(e.target.value)}
                      autoComplete="new-password"
                      className="field"
                      disabled={loading || expired}
                    />
                  </label>
                )}
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={showPassword}
                    onChange={(e) => setShowPassword(e.target.checked)}
                  />
                  <LocalizedValue value="common:password_show" />
                </label>
              </>
            )}
            {expired && (
              <p role="status" className="text-sm">
                <LocalizedValue
                  value={
                    step === "otp"
                      ? "common:otp_expired"
                      : "common:password_action_expired"
                  }
                />
              </p>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                <LocalizedValue value={error} />
              </p>
            )}
            <button
              type="submit"
              disabled={
                loading ||
                (mode !== "login" &&
                  (step === "details" ? remaining > 0 : expired))
              }
              className="button-primary w-full"
            >
              {loading ? (
                <Spinner className="size-4" />
              ) : (
                <LocalizedValue
                  value={
                    mode === "login"
                      ? "common:customer_login"
                      : step === "otp"
                        ? "common:otp_verify"
                        : step === "password"
                          ? "common:customer_save_password"
                          : "common:otp_send"
                  }
                />
              )}
            </button>
            {mode !== "login" && step !== "password" && remaining > 0 && (
              <p role="status" className="text-sm text-muted-foreground">
                <LocalizedValue
                  value={message("common:otp_resend_in", {
                    seconds: remaining,
                  })}
                />
              </p>
            )}
            {step === "otp" && (
              <button
                type="button"
                disabled={loading || remaining > 0}
                onClick={() => void sendCode()}
              >
                <LocalizedValue value="common:otp_resend" />
              </button>
            )}
            {mode === "login" ? (
              <div className="flex flex-col gap-3 text-sm">
                {(
                  ["register", "password_setup", "password_reset"] as const
                ).map((next) => (
                  <button
                    key={next}
                    type="button"
                    disabled={loading}
                    onClick={() => changeMode(next)}
                  >
                    <LocalizedValue value={titles[next]} />
                  </button>
                ))}
              </div>
            ) : (
              <>
                {step !== "details" && (
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => changeMode(mode)}
                  >
                    <LocalizedValue value="common:customer_start_again" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => changeMode("login")}
                >
                  <LocalizedValue value="common:customer_back_login" />
                </button>
              </>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
