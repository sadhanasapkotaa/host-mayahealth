import { useState } from "react";
import { Alert, View } from "react-native";
import { router } from "expo-router";
import { SectionHeading, Status } from "@/components/ui";
import { PortalPage, Action, portalStyles as s } from "@/components/portal";
import { LocalizedText as Text } from "@/components/localized-text";
import { api } from "@/lib/api/client";
import { getSession, clearSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { queryClient } from "@/lib/query-client";
import { logout } from "@/services/auth.service";
import { useLanguage, translateText } from "@/lib/language-context";
export default function SettingsScreen() {
  const { language, setLanguage } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function signOut() {
    try {
      const session = await getSession();
      if (session) await logout(session.refreshToken);
      else await clearSession();
    } finally {
      customerSessionStore.getState().clear();
      queryClient.clear();
      router.replace("/(auth)/login");
    }
  }
  function deactivate() {
    Alert.alert(
      translateText("common:deactivate"),
      translateText("common:confirm_deactivate"),
      [
        { text: translateText("common:cancel"), style: "cancel" },
        {
          text: translateText("common:deactivate"),
          style: "destructive",
          onPress: () => {
            setBusy(true);
            void api
              .patch("/members/me/deactivate")
              .then(() => signOut())
              .catch(() => setMessage("common:retry_error"))
              .finally(() => setBusy(false));
          },
        },
      ],
    );
  }
  return (
    <PortalPage
      title="common:settings"
      onBack={() =>
        router.canGoBack() ? router.back() : router.replace("/(app)/more")
      }
    >
      {message ? <Status label={message} error /> : null}
      <View style={s.card}>
        <SectionHeading>{"common:preferences"}</SectionHeading>
        <Text style={s.label}>{"common:language"}</Text>
        <View style={s.row}>
          <Action
            variant={language === "en" ? "primary" : "secondary"}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === "en" }}
            label="common:english"
            onPress={() => setLanguage("en")}
          />
          <Action
            variant={language === "ne" ? "primary" : "secondary"}
            accessibilityRole="radio"
            accessibilityState={{ checked: language === "ne" }}
            label="common:nepali"
            onPress={() => setLanguage("ne")}
          />
        </View>
      </View>
      <SectionHeading>{"common:account_actions"}</SectionHeading>
      <Action
        variant="secondary"
        label="common:logout"
        onPress={signOut}
        disabled={busy}
      />
      <Action
        variant="destructive"
        label="common:deactivate"
        onPress={deactivate}
        disabled={busy}
      />
    </PortalPage>
  );
}
