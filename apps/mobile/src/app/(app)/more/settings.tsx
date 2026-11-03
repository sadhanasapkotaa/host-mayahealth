import { useState } from "react";
import { Alert } from "react-native";
import { router } from "expo-router";
import Constants from "expo-constants";
import { Status } from "@/components/ui";
import { PortalPage } from "@/components/portal";
import { SettingsGroup } from "@/components/settings/settings-group";
import { SettingsRow } from "@/components/settings/settings-row";
import { OptionSheet } from "@/components/settings/option-sheet";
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
  const [sheetOpen, setSheetOpen] = useState(false);
  const version = Constants.expoConfig?.version ?? "";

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

      <SettingsGroup title="common:preferences">
        <SettingsRow
          icon="globe-outline"
          label="common:language"
          value={language === "ne" ? "नेपाली" : "English"}
          onPress={() => setSheetOpen(true)}
        />
      </SettingsGroup>

      {version ? (
        <SettingsGroup title="common:about">
          <SettingsRow
            icon="information-circle-outline"
            label="common:app_version"
            value={version}
          />
        </SettingsGroup>
      ) : null}

      <SettingsGroup>
        <SettingsRow
          icon="log-out-outline"
          label="common:logout"
          onPress={signOut}
          disabled={busy}
        />
      </SettingsGroup>

      <SettingsGroup>
        <SettingsRow
          icon="trash-outline"
          label="common:deactivate"
          hint="common:delete_account_hint"
          destructive
          onPress={deactivate}
          disabled={busy}
        />
      </SettingsGroup>

      <OptionSheet
        visible={sheetOpen}
        title="common:choose_language"
        selected={language === "ne" ? "ne" : "en"}
        options={[
          { value: "en", label: "common:english" },
          { value: "ne", label: "common:nepali" },
        ]}
        onSelect={(value) => setLanguage(value)}
        onClose={() => setSheetOpen(false)}
      />
    </PortalPage>
  );
}
