import { router } from "expo-router";
import { PortalPage, Action } from "@/components/portal";
export default function MoreScreen() {
  return (
    <PortalPage title="common:more">
      <Action
        label="common:family"
        onPress={() => router.push("/(app)/more/family")}
      />
      <Action
        label="common:rewards"
        onPress={() => router.push("/(app)/more/rewards")}
      />
      <Action
        label="common:settings"
        onPress={() => router.push("/(app)/more/settings")}
      />
    </PortalPage>
  );
}
