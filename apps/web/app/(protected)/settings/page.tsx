"use client";
import { useState } from "react";
import { api, logout } from "@/lib/api/client";
import { useRouter } from "next/navigation";
export default function SettingsPage() {
  const router = useRouter();
  const [message, setMessage] = useState("");
  async function password(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.currentTarget));
    try {
      await api("/members/me/change-password", {
        method: "POST",
        body: JSON.stringify(data),
      });
      setMessage("Password changed successfully.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to change password.");
    }
  }
  async function deactivate() {
    if (!confirm("Deactivate your MayaHealth account?")) return;
    await api("/members/me/deactivate", { method: "PATCH" });
    await logout();
    router.push("/login");
  }
  return (
    <>
      <div className="mb-8">
        <p className="eyebrow">Security</p>
        <h1 className="mt-3 font-serif text-4xl tracking-tight">
          Account settings
        </h1>
        <p className="mt-3 text-muted-foreground">
          Manage your access and account preferences.
        </p>
      </div>
      <div className="flex max-w-2xl flex-col gap-5">
        <form onSubmit={password} className="panel p-6 sm:p-8">
          <h2 className="font-serif text-2xl">Change password</h2>
          <div className="mt-6 flex flex-col gap-5">
            <label className="flex flex-col gap-2 text-sm font-medium">
              Current password
              <input name="currentPassword" type="password" className="field" />
            </label>
            <label className="flex flex-col gap-2 text-sm font-medium">
              New password
              <input name="newPassword" type="password" className="field" />
            </label>
            <button className="button-primary self-start">
              Update password
            </button>
            {message && (
              <p className="text-sm text-muted-foreground">{message}</p>
            )}
          </div>
        </form>
        <section className="panel border-destructive/30 p-6 sm:p-8">
          <h2 className="font-serif text-2xl">Deactivate account</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            This will disable access to your MayaHealth account.
          </p>
          <button
            onClick={deactivate}
            className="mt-6 rounded-full border border-destructive px-4 py-3 text-sm font-semibold text-destructive"
          >
            Deactivate account
          </button>
        </section>
      </div>
    </>
  );
}
