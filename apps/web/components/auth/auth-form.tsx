"use client";
import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { api } from "@/lib/api/client";
import { saveSession } from "@/lib/auth/session";
import { validateEmail, validatePassword } from "@/lib/validations/auth";
import type { Session } from "@/types";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email"));
    const password = String(form.get("password"));
    const fullName = String(form.get("fullName") ?? "");
    if (!validateEmail(email)) return setError("Enter a valid email address.");
    if (!validatePassword(password))
      return setError("Password must be at least 8 characters.");
    if (mode === "register" && !fullName.trim())
      return setError("Enter your full name.");
    setLoading(true);
    try {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password, fullName }),
        });
        router.push("/login?registered=1");
      } else {
        const session = await api<Session>("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        saveSession(session);
        router.push("/dashboard");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to continue");
    } finally {
      setLoading(false);
    }
  }
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-5 py-10">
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
          <form onSubmit={submit} className="mt-8 flex flex-col gap-5">
            {mode === "register" && (
              <label className="flex flex-col gap-2 text-sm font-medium">
                Full name
                <input
                  name="fullName"
                  className="field"
                  placeholder="Alex Morgan"
                  autoComplete="name"
                />
              </label>
            )}
            <label className="flex flex-col gap-2 text-sm font-medium">
              Email address
              <input
                name="email"
                type="email"
                className="field"
                placeholder="you@example.com"
                autoComplete="email"
              />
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
              />
            </label>
            {error && (
              <p role="alert" className="text-sm text-destructive">
                {error}
              </p>
            )}
            <button disabled={loading} className="button-primary w-full">
              {loading
                ? "Please wait…"
                : mode === "login"
                  ? "Sign in"
                  : "Create account"}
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
