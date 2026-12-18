import { useEffect, useState, type FormEvent } from "react";
import { Plus, ShieldCheck } from "lucide-react";
import type { OrganizationSummary, OtpRequestResponse } from "@mayahealth/types/customer";
import { normalizePhone } from "@mayahealth/types/phone";
import { useLanguage } from "@/components/language/language-provider";
import styles from "./admin.module.css";

type Props = {
  busy: boolean;
  superadmin: boolean;
  run: (action: () => Promise<void>) => Promise<void>;
  call: <T>(path: string, body: object) => Promise<T>;
  onCreated: (organization: OrganizationSummary) => void;
};

type Enrollment = {
  phone: string;
  fullName: string;
  requestId: string;
  verificationProof?: string;
};

export function OrganizationForm({ busy, superadmin, run, call, onCreated }: Props) {
  const { localize: t } = useLanguage();
  const [mode, setMode] = useState<"existing" | "new">("existing");
  const [name, setName] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment>();
  const [managerMayaId, setManagerMayaId] = useState("");
  const [retryAt, setRetryAt] = useState<number>();
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(() => setRetryAt(undefined), Math.max(0, retryAt - Date.now()));
    return () => clearTimeout(timer);
  }, [retryAt]);

  async function sendCode(details: Enrollment) {
    const result = await call<OtpRequestResponse>("/members/enrollment/otp/request", {
      phone: details.phone,
      requestId: details.requestId,
      consentAccepted: true,
    });
    setEnrollment(details);
    setNotice(result.message);
    setRetryAt(Date.now() + result.retryAfter * 1000);
  }

  async function createOrganization(mayaId: string) {
    const organization = await call<OrganizationSummary>("/admin/organizations", {
      name: name.trim(),
      managerMayaId: mayaId,
    });
    onCreated(organization);
    setName("");
    setFullName("");
    setPhone("");
    setEnrollment(undefined);
    setManagerMayaId("");
    setRetryAt(undefined);
    setMode("existing");
    setNotice(`${organization.name} was created.`);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(async () => {
      setNotice("");
      if (!name.trim()) throw new Error("Enter an organization name.");
      if (mode === "existing" || managerMayaId) {
        await createOrganization(managerMayaId.trim());
        return;
      }
      if (!enrollment) {
        const normalized = normalizePhone(phone);
        if (!normalized) throw new Error("Enter a valid Nepal mobile number.");
        if (!fullName.trim()) throw new Error("Enter the manager’s full name.");
        await sendCode({ phone: normalized, fullName: fullName.trim(), requestId: crypto.randomUUID() });
        return;
      }

      const context = {
        phone: enrollment.phone,
        requestId: enrollment.requestId,
        consentAccepted: true,
      };
      let proof = enrollment.verificationProof;
      if (!proof) {
        const verified = await call<{ verificationProof: string }>("/members/enrollment/otp/verify", {
          ...context,
          otp: data.get("otp"),
        });
        proof = verified.verificationProof;
        setEnrollment({ ...enrollment, verificationProof: proof });
      }

      const manager = await call<{ mayaId: string }>("/members/enroll", {
        ...context,
        fullName: enrollment.fullName,
        verificationProof: proof,
        vitals: {},
      });
      setManagerMayaId(manager.mayaId);
      await createOrganization(manager.mayaId);
    });
  }

  return (
    <section className={styles.card} aria-labelledby="create-organization">
      <div className={styles.cardHeader}>
        <div className="flex items-center gap-3">
          <span className={styles.iconTile}><Plus aria-hidden="true" size={20} /></span>
          <h2 id="create-organization" className="text-lg font-bold">{t("common:org_create")}</h2>
        </div>
      </div>
      <form className={styles.cardBody + " grid gap-4"} onSubmit={submit}>
        <label className="grid gap-1.5 text-sm font-semibold">
          {t("common:org_name")}
          <input className={styles.input} name="name" required maxLength={120}
            value={name} onChange={(event) => setName(event.target.value)} />
        </label>
        {superadmin && (
          <fieldset disabled={busy || Boolean(managerMayaId && mode === "new")}>
            <legend className="mb-1.5 text-sm font-semibold">Organization manager</legend>
            <div className="grid grid-cols-2 gap-1 rounded-xl bg-image-surface p-1">
              {([
                ["existing", "Existing member"],
                ["new", "New manager"],
              ] as const).map(([value, label]) => (
                <label key={value} className="relative cursor-pointer">
                  <input className="peer sr-only" type="radio" name="manager-mode" value={value}
                    checked={mode === value}
                    onChange={() => {
                      setMode(value);
                      setEnrollment(undefined);
                      setManagerMayaId("");
                      setNotice("");
                    }} />
                  <span className="block rounded-lg border border-transparent px-2 py-2.5 text-center text-sm font-semibold text-muted-foreground peer-checked:border-border peer-checked:bg-card peer-checked:text-primary peer-focus-visible:outline-2 peer-focus-visible:outline-ring">
                    {label}
                  </span>
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {mode === "existing" && (
          <label className="grid gap-1.5 text-sm font-semibold">
            {t("common:org_manager_id")}
            <input className={styles.input} name="managerMayaId" required maxLength={100}
              value={managerMayaId} onChange={(event) => setManagerMayaId(event.target.value)} />
          </label>
        )}
        {mode === "new" && !enrollment && (
          <>
            <label className="grid gap-1.5 text-sm font-semibold">
              {t("pharmacist-add-staff:full_name_eeb692")}
              <input className={styles.input} name="fullName" autoComplete="off" required maxLength={120}
                value={fullName} onChange={(event) => setFullName(event.target.value)} />
            </label>
            <label className="grid gap-1.5 text-sm font-semibold">
              Mobile number
              <input className={styles.input} name="phone" type="tel" autoComplete="off" required
                value={phone} onChange={(event) => setPhone(event.target.value)} />
            </label>
            <label className="flex items-start gap-2 text-sm">
              <input className="mt-1" type="checkbox" name="consentAccepted" required />
              The manager consents to phone verification and enrollment.
            </label>
          </>
        )}
        {mode === "new" && enrollment && (
          <div className="grid gap-3 rounded-xl border border-border bg-image-surface p-4 text-sm">
            <p className="flex items-center gap-2 font-semibold">
              <ShieldCheck aria-hidden="true" size={17} /> {enrollment.fullName} · {enrollment.phone}
            </p>
            {managerMayaId ? (
              <p>Manager enrolled as {managerMayaId}. Submit again to finish creating the organization.</p>
            ) : enrollment.verificationProof ? (
              <p>Phone code accepted. Submit again to finish enrollment.</p>
            ) : (
              <label className="grid gap-1.5 font-semibold">
                Six-digit verification code
                <input key={enrollment.requestId} className={styles.input} name="otp" type="text"
                  autoComplete="one-time-code" inputMode="numeric" pattern="[0-9]{6}" maxLength={6} required />
              </label>
            )}
            {managerMayaId ? (
              <button type="button" className="justify-self-start font-semibold underline" disabled={busy}
                onClick={() => { setMode("existing"); setEnrollment(undefined); setNotice(""); }}>
                Use this Maya ID
              </button>
            ) : (
              <div className="flex flex-wrap gap-4">
                <button type="button" className="font-semibold underline" disabled={busy || Boolean(retryAt)}
                  onClick={() => void run(() => sendCode({
                    fullName: enrollment.fullName, phone: enrollment.phone, requestId: crypto.randomUUID(),
                  }))}>
                  {retryAt ? "Resend available shortly" : "Resend code"}
                </button>
                <button type="button" className="font-semibold underline" disabled={busy}
                  onClick={() => { setEnrollment(undefined); setNotice(""); }}>
                  Change manager details
                </button>
              </div>
            )}
          </div>
        )}
        {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
        <button className={styles.primaryButton + " w-full"} disabled={busy}>
          {mode === "existing" || managerMayaId
            ? t("common:org_create")
            : !enrollment ? "Request verification code" : enrollment.verificationProof
              ? "Finish enrollment and create organization" : "Verify and create organization"}
        </button>
      </form>
    </section>
  );
}
