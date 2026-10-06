"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { normalizePhone } from "@mayahealth/types/phone";
import { message } from "@mayahealth/i18n/core";
import type { OtpRequestResponse, Session } from "@mayahealth/types/customer";
import {
  LocalizedValue,
  useLanguage,
} from "@/components/language/language-provider";
import { api, ApiRequestError } from "@/lib/api/client";
import { saveSession } from "@/lib/auth/session";
import { BrandLogo } from "@/components/brand-logo";
import { Spinner } from "@/components/ui/spinner";

export default function AuthForm() {
  const { localize, language, setLanguage } = useLanguage();
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState("");
  const [fullName, setFullName] = useState("");
  const [otp, setOtp] = useState("");
  const [codeRequested, setCodeRequested] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resendAt, setResendAt] = useState(0);
  const [expiresAt, setExpiresAt] = useState(0);
  const [now, setNow] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(timer);
  }, []);

  const remaining = Math.max(0, Math.ceil((resendAt - now) / 1_000));
  const expired = codeRequested && now >= expiresAt;

  function showError(cause: unknown) {
    if (cause instanceof ApiRequestError && cause.retryAfter) {
      setResendAt(Date.now() + cause.retryAfter * 1_000);
      setNow(Date.now());
    }
    setError(
      cause instanceof Error && !(cause instanceof TypeError)
        ? cause.message
        : "common:otp_connection_error",
    );
  }

  async function sendCode() {
    if (loading || remaining > 0) return;
    const phone = normalizePhone(phoneNumber);
    if (!phone) {
      setError("common:otp_invalid_phone");
      return;
    }
    if (!fullName.trim() || fullName.trim().length > 120) {
      setError("common:otp_invalid_name");
      return;
    }
    setLoading(true);
    setError("");
    setNow(Date.now());
    setResendAt(Date.now() + 60_000);
    if (codeRequested) setExpiresAt(0);
    try {
      const result = await api<OtpRequestResponse>(
        "/auth/otp/request",
        {
          method: "POST",
          body: JSON.stringify({
            phoneNumber: phone,
            fullName: fullName.trim(),
          }),
        },
        false,
      );
      setPhoneNumber(phone);
      setCodeRequested(true);
      setOtp("");
      setExpiresAt(Date.now() + result.expiresIn * 1_000);
      setResendAt(Date.now() + result.retryAfter * 1_000);
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!codeRequested) {
      await sendCode();
      return;
    }
    if (loading) return;
    if (expired) {
      setError("common:otp_expired");
      return;
    }
    if (!/^\d{6}$/.test(otp)) {
      setError("common:otp_invalid_format");
      return;
    }
    setLoading(true);
    setError("");
    try {
      const session = await api<Session>(
        "/auth/otp/verify",
        {
          method: "POST",
          body: JSON.stringify({ phoneNumber, otp }),
        },
        false,
      );
      saveSession(session);
      router.push("/dashboard");
    } catch (cause) {
      showError(cause);
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-md">
        <div className="mb-12 flex flex-wrap items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-3">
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
            <LocalizedValue value="common:otp_title" />
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            <LocalizedValue value="common:otp_description" />
          </p>
          <form
            onSubmit={submit}
            noValidate
            className="mt-8 flex flex-col gap-5"
            aria-busy={loading}
          >
            {!codeRequested ? (
              <>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  <LocalizedValue value="common:otp_name" />
                  <input
                    name="fullName"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setError("");
                    }}
                    maxLength={120}
                    autoComplete="name"
                    className="field"
                    disabled={loading}
                  />
                </label>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  <LocalizedValue value="common:otp_phone" />
                  <input
                    name="phoneNumber"
                    type="tel"
                    value={phoneNumber}
                    onChange={(e) => {
                      setPhoneNumber(e.target.value);
                      setError("");
                    }}
                    placeholder="98XXXXXXXX"
                    maxLength={20}
                    autoComplete="tel"
                    className="field"
                    disabled={loading}
                  />
                </label>
              </>
            ) : (
              <>
                <p className="text-sm" role="status">
                  <LocalizedValue value="common:otp_check_sms" />
                </p>
                <label className="flex flex-col gap-2 text-sm font-medium">
                  <LocalizedValue value="common:otp_code" />
                  <input
                    name="otp"
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]{6}"
                    maxLength={6}
                    autoComplete="one-time-code"
                    value={otp}
                    onChange={(e) => {
                      setOtp(e.target.value);
                      setError("");
                    }}
                    className="field tracking-widest"
                    disabled={loading || expired}
                    autoFocus
                  />
                </label>
                {expired && (
                  <p role="status" className="text-sm text-muted-foreground">
                    <LocalizedValue value="common:otp_expired" />
                  </p>
                )}
              </>
            )}
            {error && (
              <p role="alert" className="text-sm text-destructive">
                <LocalizedValue value={error} />
              </p>
            )}
            <button
              type="submit"
              disabled={loading || (codeRequested ? expired : remaining > 0)}
              className="button-primary w-full"
            >
              {loading ? (
                <span className="flex items-center justify-center gap-2">
                  <Spinner className="size-4" />
                  <LocalizedValue value="common:otp_working" />
                </span>
              ) : (
                <LocalizedValue
                  value={
                    codeRequested ? "common:otp_verify" : "common:otp_send"
                  }
                />
              )}
            </button>
            {remaining > 0 && (
              <p role="status" className="text-sm text-muted-foreground">
                <LocalizedValue
                  value={message("common:otp_resend_in", {
                    seconds: remaining,
                  })}
                />
              </p>
            )}
            {codeRequested && (
              <div className="flex justify-between gap-4 text-sm">
                <button
                  type="button"
                  disabled={loading || remaining > 0}
                  onClick={() => void sendCode()}
                  className="disabled:opacity-50"
                >
                  <LocalizedValue value="common:otp_resend" />
                </button>
                <button
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setCodeRequested(false);
                    setOtp("");
                    setError("");
                  }}
                >
                  <LocalizedValue value="common:otp_edit_phone" />
                </button>
              </div>
            )}
          </form>
        </div>
      </div>
    </main>
  );
}
