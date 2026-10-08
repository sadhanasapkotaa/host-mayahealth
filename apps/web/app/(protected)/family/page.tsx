"use client";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { LocalizedValue } from "@/components/language/language-provider";
import { getMember } from "@/lib/auth/session";
import { api } from "@/lib/api/client";
import type { FamilyInvitation, FamilyMember } from "@mayahealth/types/family";

const invitationText = {
  incoming: "web-family:incoming",
  outgoing: "web-family:outgoing",
  pending: "web-family:pending",
  expired: "web-family:expired",
  declined: "web-family:declined",
  cancelled: "web-family:cancelled",
} as const;
const deliveryText = {
  pending: "web-family:delivery_pending",
  queued: "web-family:delivery_queued",
  failed: "web-family:delivery_failed",
} as const;
const L = ({ id }: { id: string }) => <LocalizedValue value={id} />;
function subscribeSession(onChange: () => void) {
  window.addEventListener("maya-session-changed", onChange);
  return () => window.removeEventListener("maya-session-changed", onChange);
}
function readIdentity() {
  const member = getMember();
  return member?.memberId ?? member?.mayaId ?? "";
}
export default function FamilyPage() {
  const identity = useSyncExternalStore(
    subscribeSession,
    readIdentity,
    () => "",
  );
  return identity ? <FamilyContent key={identity} /> : null;
}

function FamilyContent() {
  const [members, setMembers] = useState<FamilyMember[]>([]);
  const [invitations, setInvitations] = useState<FamilyInvitation[]>([]);
  const [labels, setLabels] = useState<Record<string, string>>({});
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const locked = useRef(false);
  async function load(signal?: AbortSignal) {
    const [connections, pending] = await Promise.all([
      api<FamilyMember[]>("/members/family", { signal }),
      api<FamilyInvitation[]>("/members/family/invitations", { signal }),
    ]);
    setMembers(connections);
    setInvitations(pending);
    setLabels(
      Object.fromEntries(
        connections.map((member) => [member._id, member.relationship]),
      ),
    );
    setLoading(false);
  }
  useEffect(() => {
    const controller = new AbortController();
    const timer = setTimeout(
      () =>
        void load(controller.signal).catch(() => {
          if (!controller.signal.aborted) {
            setError("web-family:load_error");
            setLoading(false);
          }
        }),
      0,
    );
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, []);
  async function action(path: string, method = "POST", body: object = {}) {
    if (locked.current) return;
    locked.current = true;
    setBusy(true);
    setError("");
    try {
      await api(path, {
        method,
        ...(method !== "DELETE" ? { body: JSON.stringify(body) } : {}),
      });
      await load();
      if (path === "/members/family/invitations") {
        setPhone("");
        setRelationship("");
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "web-family:action_error",
      );
      await load().catch(() => {});
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }
  const buttonClass = "rounded-lg border px-4 py-2 text-sm disabled:opacity-50";
  return (
    <main className="flex flex-col gap-6">
      <h1 className="font-sans text-3xl">
        <L id="web-family:family_4efb6c" />
      </h1>
      <p className="text-muted-foreground">
        <L id="web-family:privacy" />
      </p>
      {error && (
        <p role="alert">
          <LocalizedValue value={error} />
        </p>
      )}
      {loading ? (
        <p>
          <L id="web-family:loading_family_members_c4d0b1" />
        </p>
      ) : (
        <>
          {members.length === 0 && (
            <p>
              <L id="web-family:empty_connections" />
            </p>
          )}
          {members.map((member) => (
            <article
              key={member._id}
              className="rounded-2xl border bg-card p-5"
            >
              <h2 className="text-xl font-medium">{member.fullName}</h2>
              <label className="mt-3 flex flex-col gap-2">
                <L id="web-family:private_label" />
                <input
                  className="rounded-lg border bg-background p-2"
                  value={labels[member._id] ?? ""}
                  maxLength={80}
                  disabled={busy}
                  onChange={(e) =>
                    setLabels((previous) => ({
                      ...previous,
                      [member._id]: e.target.value,
                    }))
                  }
                />
              </label>
              <div className="mt-3 flex gap-3">
                <button
                  className={buttonClass}
                  disabled={busy}
                  onClick={() =>
                    void action(
                      `/members/family/connections/${member._id}`,
                      "PATCH",
                      { relationship: labels[member._id] ?? "" },
                    )
                  }
                >
                  <L id="web-family:save_label" />
                </button>
                <button
                  className={buttonClass}
                  disabled={busy}
                  onClick={() =>
                    void action(
                      `/members/family/connections/${member._id}`,
                      "DELETE",
                    )
                  }
                >
                  <L id="web-family:unlink" />
                </button>
              </div>
            </article>
          ))}
          <h2 className="text-2xl">
            <L id="web-family:invitations" />
          </h2>
          {invitations.length === 0 && (
            <p>
              <L id="web-family:empty_invitations" />
            </p>
          )}
          {invitations.map((invite) => (
            <article
              key={invite._id}
              className="rounded-2xl border bg-card p-5"
            >
              <h3 className="font-medium">
                {invite.direction === "incoming"
                  ? invite.fullName
                  : invite.maskedPhone}
              </h3>
              <p>
                <L id={invitationText[invite.direction]} /> ·{" "}
                <L id={invitationText[invite.status]} />
              </p>
              {invite.direction === "outgoing" &&
                invite.status === "pending" && (
                  <p role="status">
                    <L id={deliveryText[invite.delivery ?? "pending"]} />
                  </p>
                )}
              {invite.status === "pending" && (
                <div className="mt-3 flex flex-col gap-3">
                  {invite.direction === "incoming" ? (
                    <>
                      <label className="flex flex-col gap-2">
                        <L id="web-family:private_label" />
                        <input
                          className="rounded-lg border bg-background p-2"
                          maxLength={80}
                          disabled={busy}
                          value={labels[invite._id] ?? ""}
                          onChange={(e) =>
                            setLabels((previous) => ({
                              ...previous,
                              [invite._id]: e.target.value,
                            }))
                          }
                        />
                      </label>
                      <div className="flex gap-3">
                        <button
                          className={buttonClass}
                          disabled={busy}
                          onClick={() =>
                            void action(
                              `/members/family/invitations/${invite._id}/accept`,
                              "POST",
                              { relationship: labels[invite._id] ?? "" },
                            )
                          }
                        >
                          <L id="web-family:accept" />
                        </button>
                        <button
                          className={buttonClass}
                          disabled={busy}
                          onClick={() =>
                            void action(
                              `/members/family/invitations/${invite._id}/decline`,
                            )
                          }
                        >
                          <L id="web-family:decline" />
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="flex gap-3">
                      <button
                        className={buttonClass}
                        disabled={busy}
                        onClick={() =>
                          void action(
                            `/members/family/invitations/${invite._id}/resend`,
                          )
                        }
                      >
                        <L id="web-family:resend" />
                      </button>
                      <button
                        className={buttonClass}
                        disabled={busy}
                        onClick={() =>
                          void action(
                            `/members/family/invitations/${invite._id}/cancel`,
                          )
                        }
                      >
                        <L id="web-family:cancel" />
                      </button>
                    </div>
                  )}
                </div>
              )}
            </article>
          ))}
        </>
      )}
      <form
        className="flex flex-col gap-4 rounded-2xl border bg-card p-5"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void action("/members/family/invitations", "POST", {
            phone,
            relationship,
          });
        }}
      >
        <h2 className="text-2xl">
          <L id="web-family:invite" />
        </h2>
        <label className="flex flex-col gap-2">
          <L id="web-family:phone_77064d" />
          <input
            type="tel"
            required
            disabled={busy}
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="rounded-lg border bg-background p-2"
          />
        </label>
        <label className="flex flex-col gap-2">
          <L id="web-family:private_label" />
          <input
            disabled={busy}
            maxLength={80}
            value={relationship}
            onChange={(e) => setRelationship(e.target.value)}
            className="rounded-lg border bg-background p-2"
          />
        </label>
        <button type="submit" disabled={busy} className={buttonClass}>
          <L id="web-family:send_invitation" />
        </button>
      </form>
    </main>
  );
}
