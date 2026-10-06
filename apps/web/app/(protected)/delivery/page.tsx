"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api/client";
import { useLanguage } from "@/components/language/language-provider";
import { Button } from "@/components/ui/button";
import {
  DELIVERY_FIELDS,
  DELIVERY_STATUS_LABELS,
  EMPTY_DELIVERY_ADDRESS,
  type DeliveryAddress,
  type DeliveryAddressInput,
  type DeliveryAddresses,
  type DeliveryOrder,
} from "@mayahealth/types/customer";

export default function DeliveryPage() {
  const { localize: t, language } = useLanguage();
  const [book, setBook] = useState<DeliveryAddresses>({
    addresses: [],
    defaultAddressId: null,
  });
  const [orders, setOrders] = useState<DeliveryOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [notice, setNotice] = useState("");
  const [form, setForm] = useState<DeliveryAddressInput>({
    ...EMPTY_DELIVERY_ADDRESS,
  });
  const [editing, setEditing] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const lock = useRef(false);
  const load = useCallback(async () => {
    try {
      const [addresses, deliveries] = await Promise.all([
        api<DeliveryAddresses>("/delivery/addresses"),
        api<DeliveryOrder[]>("/delivery/orders"),
      ]);
      setBook(addresses);
      setOrders(deliveries);
      setError(false);
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const initial = setTimeout(() => void load(), 0);
    const timer = setInterval(() => {
      if (!lock.current && document.visibilityState === "visible") void load();
    }, 30000);
    return () => {
      clearTimeout(initial);
      clearInterval(timer);
    };
  }, [load]);
  async function mutate(
    path: string,
    method: string,
    body?: unknown,
    message?: string,
  ) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError(false);
    setNotice("");
    try {
      setBook(
        await api<DeliveryAddresses>(path, {
          method,
          ...(body ? { body: JSON.stringify(body) } : {}),
        }),
      );
      if (message) setNotice(message);
      if (body) {
        setShowForm(false);
        setEditing(null);
        setForm({ ...EMPTY_DELIVERY_ADDRESS });
      }
    } catch {
      setError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  function edit(address?: DeliveryAddress) {
    setForm(address ? { ...address } : { ...EMPTY_DELIVERY_ADDRESS });
    setEditing(address?._id ?? null);
    setShowForm(true);
    setNotice("");
  }
  const date = (value: string) =>
    new Date(value).toLocaleString(language === "ne" ? "ne-NP" : "en-NP");
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-4 sm:p-8">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-semibold">{t("delivery:title")}</h1>
        <Button
          variant="outline"
          disabled={busy || loading}
          onClick={() => void load()}
        >
          {t("delivery:refresh")}
        </Button>
      </div>
      {error && (
        <p role="alert" className="text-destructive">
          {t("delivery:error")}
        </p>
      )}
      {notice && <p role="status">{t(notice)}</p>}
      {loading ? (
        <p role="status">{t("delivery:loading")}</p>
      ) : (
        <>
          <section className="flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">
                {t("delivery:addresses")}
              </h2>
              <Button disabled={busy} onClick={() => edit()}>
                {t("delivery:add")}
              </Button>
            </div>
            {showForm && (
              <form
                className="grid gap-4 rounded-2xl border bg-card p-5 sm:grid-cols-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void mutate(
                    `/delivery/addresses${editing ? "/" + editing : ""}`,
                    editing ? "PATCH" : "POST",
                    form,
                    "delivery:saved",
                  );
                }}
              >
                {DELIVERY_FIELDS.map(([field, label]) => (
                  <label
                    key={field}
                    className="flex flex-col gap-2 text-sm font-medium"
                  >
                    {t(label)}
                    <input
                      required={!["landmark", "instructions"].includes(field)}
                      maxLength={field === "instructions" ? 500 : 200}
                      type={field === "phone" ? "tel" : "text"}
                      value={form[field]}
                      disabled={busy}
                      onChange={(event) =>
                        setForm({ ...form, [field]: event.target.value })
                      }
                      className="rounded-lg border bg-background p-3"
                    />
                  </label>
                ))}
                <div className="flex gap-2 sm:col-span-2">
                  <Button disabled={busy} type="submit">
                    {t("delivery:save")}
                  </Button>
                  <Button
                    disabled={busy}
                    type="button"
                    variant="outline"
                    onClick={() => setShowForm(false)}
                  >
                    {t("delivery:cancel")}
                  </Button>
                </div>
              </form>
            )}
            {!book.addresses.length && (
              <p className="rounded-xl border border-dashed p-6 text-muted-foreground">
                {t("delivery:emptyAddresses")}
              </p>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              {book.addresses.map((address) => (
                <article
                  key={address._id}
                  className="flex flex-col gap-2 rounded-2xl border bg-card p-5"
                >
                  <div className="flex justify-between gap-2">
                    <h3 className="font-semibold">{address.label}</h3>
                    {book.defaultAddressId === address._id && (
                      <span className="text-sm text-primary">
                        {t("delivery:default")}
                      </span>
                    )}
                  </div>
                  <p>
                    {address.recipient} · {address.phone}
                  </p>
                  <p>
                    {address.street}, {address.city}
                  </p>
                  {address.landmark && <p>{address.landmark}</p>}
                  {address.instructions && (
                    <p className="text-sm text-muted-foreground">
                      {address.instructions}
                    </p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-2">
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => edit(address)}
                    >
                      {t("delivery:edit")}
                    </Button>
                    {book.defaultAddressId !== address._id && (
                      <Button
                        variant="outline"
                        disabled={busy}
                        onClick={() =>
                          void mutate(
                            `/delivery/addresses/${address._id}/default`,
                            "PATCH",
                            undefined,
                            "delivery:preferred",
                          )
                        }
                      >
                        {t("delivery:makeDefault")}
                      </Button>
                    )}
                    <Button
                      variant="outline"
                      disabled={busy}
                      onClick={() => {
                        if (window.confirm(t("delivery:deleteConfirm")))
                          void mutate(
                            `/delivery/addresses/${address._id}`,
                            "DELETE",
                            undefined,
                            "delivery:removed",
                          );
                      }}
                    >
                      {t("delivery:delete")}
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </section>
          <section className="flex flex-col gap-4">
            <h2 className="text-xl font-semibold">{t("delivery:orders")}</h2>
            {!orders.length && (
              <p className="rounded-xl border border-dashed p-6 text-muted-foreground">
                {t("delivery:emptyOrders")}
              </p>
            )}
            {orders.map((order) => (
              <article
                key={order._id}
                className="rounded-2xl border bg-card p-5"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <div>
                    <h3 className="font-semibold">{order.pharmacyName}</h3>
                    <p className="text-xs text-muted-foreground">
                      #{order._id.slice(-8).toUpperCase()} ·{" "}
                      {date(order.createdAt)}
                    </p>
                  </div>
                  <strong>{t(DELIVERY_STATUS_LABELS[order.status])}</strong>
                </div>
                <ul className="my-4">
                  {order.items.map((item, index) => (
                    <li key={index}>
                      {item.name} × {item.quantity}
                    </li>
                  ))}
                </ul>
                <p className="text-sm">
                  {t("delivery:destination")}: {order.address.recipient} ·{" "}
                  {order.address.street}, {order.address.city}
                </p>
                {order.estimatedDelivery &&
                  !["delivered", "cancelled"].includes(order.status) && (
                    <p className="mt-2 text-sm">
                      {t("delivery:estimate")}: {date(order.estimatedDelivery)}
                    </p>
                  )}
                <ol className="mt-5 flex flex-col gap-3 border-l-2 border-primary pl-4">
                  {order.history.map((event, index) => (
                    <li key={index}>
                      <p className="font-medium">
                        {t(DELIVERY_STATUS_LABELS[event.status])}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {date(event.at)}
                      </p>
                      {event.note && <p className="text-sm">{event.note}</p>}
                    </li>
                  ))}
                </ol>
              </article>
            ))}
          </section>
        </>
      )}
    </div>
  );
}
