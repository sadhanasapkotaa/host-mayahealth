import { useRef, useState } from "react";
import { normalizePhone } from "@mayahealth/types/phone";
import { Alert, Platform, View } from "react-native";
import { router } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { PortalPage, Input } from "@/components/portal";
import { Action, Status, textStyles, uiStyles } from "@/components/ui";
import { LocalizedText as Text } from "@/components/localized-text";
import { useLanguage } from "@/lib/language-context";
import { useCustomerSession } from "@/lib/session-store";
import { api } from "@/lib/api/client";
import {
  DELIVERY_FIELDS,
  DELIVERY_STATUS_LABELS,
  EMPTY_DELIVERY_ADDRESS,
  type DeliveryAddress,
  type DeliveryAddressInput,
  type DeliveryAddresses,
  type DeliveryOrder,
} from "@mayahealth/types/customer";

export default function DeliveryScreen() {
  const { t, language } = useLanguage();
  const member = useCustomerSession((state) => state.user);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [validation, setValidation] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState<DeliveryAddressInput>({
    ...EMPTY_DELIVERY_ADDRESS,
  });
  const lock = useRef(false);
  const query = useQuery({
    queryKey: ["customer-portal", member?.mayaId, "delivery"],
    enabled: Boolean(member),
    queryFn: async () => {
      const [book, orders] = await Promise.all([
        api.get<DeliveryAddresses>("/delivery/addresses"),
        api.get<DeliveryOrder[]>("/delivery/orders"),
      ]);
      return { book: book.data, orders: orders.data };
    },
    refetchInterval: 30000,
  });
  async function mutate(
    path: string,
    method: string,
    body?: unknown,
    message?: string,
  ) {
    if (lock.current) return;
    setValidation("");
    if (body) {
      if (
        DELIVERY_FIELDS.some(
          ([field]) =>
            !["landmark", "instructions"].includes(field) &&
            !form[field].trim(),
        )
      ) {
        setValidation("delivery:required");
        return;
      }
      if (!normalizePhone(form.phone)) {
        setValidation("delivery:invalidPhone");
        return;
      }
      if (
        DELIVERY_FIELDS.some(
          ([field]) =>
            form[field].length > (field === "instructions" ? 500 : 200),
        )
      ) {
        setValidation("delivery:tooLong");
        return;
      }
    }
    lock.current = true;
    setBusy(true);
    setError(false);
    setNotice("");
    try {
      await api.request({ url: path, method, data: body });
      if (body) {
        setShowForm(false);
        setEditing(null);
        setForm({ ...EMPTY_DELIVERY_ADDRESS });
      }
      if (message) setNotice(message);
      await query.refetch();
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
  function remove(id: string) {
    const perform = () =>
      void mutate(
        `/delivery/addresses/${id}`,
        "DELETE",
        undefined,
        "delivery:removed",
      );
    if (Platform.OS === "web") {
      if (window.confirm(t("delivery:deleteConfirm"))) perform();
    } else
      Alert.alert(t("delivery:deleteConfirm"), undefined, [
        { text: t("delivery:cancel"), style: "cancel" },
        { text: t("delivery:delete"), style: "destructive", onPress: perform },
      ]);
  }
  const book = query.data?.book;
  const date = (value: string) =>
    new Date(value).toLocaleString(language === "ne" ? "ne-NP" : "en-NP");
  return (
    <PortalPage
      title="delivery:title"
      onBack={() => router.back()}
      actions={
        <Action
          compact
          variant="secondary"
          label="delivery:refresh"
          disabled={busy || query.isFetching}
          onPress={() => void query.refetch()}
        />
      }
    >
      {validation && <Status label={validation} error />}
      {(error || query.isError) && <Status label="delivery:error" error />}
      {notice && <Status label={notice} />}
      {query.isPending && <Status label="delivery:loading" loading />}
      {book && (
        <>
          <View style={uiStyles.row}>
            <Text style={textStyles.heading}>delivery:addresses</Text>
            <Action
              compact
              label="delivery:add"
              disabled={busy}
              onPress={() => edit()}
            />
          </View>
          {showForm && (
            <View style={uiStyles.card}>
              {DELIVERY_FIELDS.map(([field, label]) => (
                <Input
                  key={field}
                  label={label}
                  value={form[field]}
                  disabled={busy}
                  onChangeText={(value) => setForm({ ...form, [field]: value })}
                />
              ))}
              <Action
                label="delivery:save"
                disabled={busy}
                onPress={() =>
                  void mutate(
                    `/delivery/addresses${editing ? "/" + editing : ""}`,
                    editing ? "PATCH" : "POST",
                    form,
                    "delivery:saved",
                  )
                }
              />
              <Action
                label="delivery:cancel"
                variant="secondary"
                disabled={busy}
                onPress={() => setShowForm(false)}
              />
            </View>
          )}
          {!book.addresses.length && <Status label="delivery:emptyAddresses" />}
          {book.addresses.map((address) => (
            <View style={uiStyles.card} key={address._id}>
              <View style={uiStyles.row}>
                <Text style={textStyles.heading}>{address.label}</Text>
                {book.defaultAddressId === address._id && (
                  <Text style={textStyles.label}>delivery:default</Text>
                )}
              </View>
              <Text style={textStyles.body}>
                {address.recipient} · {address.phone}
              </Text>
              <Text style={textStyles.body}>
                {address.street}, {address.city}
              </Text>
              {Boolean(address.landmark) && (
                <Text style={textStyles.body}>{address.landmark}</Text>
              )}
              {Boolean(address.instructions) && (
                <Text style={textStyles.supporting}>
                  {address.instructions}
                </Text>
              )}
              <View style={uiStyles.row}>
                <Action
                  compact
                  variant="secondary"
                  label="delivery:edit"
                  disabled={busy}
                  onPress={() => edit(address)}
                />
                {book.defaultAddressId !== address._id && (
                  <Action
                    compact
                    variant="secondary"
                    label="delivery:makeDefault"
                    disabled={busy}
                    onPress={() =>
                      void mutate(
                        `/delivery/addresses/${address._id}/default`,
                        "PATCH",
                        undefined,
                        "delivery:preferred",
                      )
                    }
                  />
                )}
                <Action
                  compact
                  variant="destructive"
                  label="delivery:delete"
                  disabled={busy}
                  onPress={() => remove(address._id)}
                />
              </View>
            </View>
          ))}
          <Text style={textStyles.heading}>delivery:orders</Text>
          {!query.data?.orders.length && (
            <Status label="delivery:emptyOrders" />
          )}
          {query.data?.orders.map((order) => (
            <View style={uiStyles.card} key={order._id}>
              <Text style={textStyles.heading}>{order.pharmacyName}</Text>
              <Text style={textStyles.supporting}>
                #{order._id.slice(-8).toUpperCase()} · {date(order.createdAt)}
              </Text>
              <Text style={textStyles.label}>
                {DELIVERY_STATUS_LABELS[order.status]}
              </Text>
              {order.items.map((item, index) => (
                <Text key={index} style={textStyles.body}>
                  {item.name} × {item.quantity}
                </Text>
              ))}
              <Text style={textStyles.label}>delivery:destination</Text>
              <Text style={textStyles.body}>
                {order.address.recipient} · {order.address.street},{" "}
                {order.address.city}
              </Text>
              {order.estimatedDelivery &&
                !["delivered", "cancelled"].includes(order.status) && (
                  <View>
                    <Text style={textStyles.label}>delivery:estimate</Text>
                    <Text style={textStyles.body}>
                      {date(order.estimatedDelivery)}
                    </Text>
                  </View>
                )}
              {order.history.map((event, index) => (
                <View key={index} style={uiStyles.notice}>
                  <Text style={textStyles.label}>
                    {DELIVERY_STATUS_LABELS[event.status]}
                  </Text>
                  <Text style={textStyles.supporting}>{date(event.at)}</Text>
                  {Boolean(event.note) && (
                    <Text style={textStyles.body}>{event.note}</Text>
                  )}
                </View>
              ))}
            </View>
          ))}
        </>
      )}
    </PortalPage>
  );
}
