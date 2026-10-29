import { PortalPage } from "@/components/portal";
import { VitalsPanel } from "@/components/vitals-panel";

export default function VitalsScreen() {
  return (
    <PortalPage title="common:vitals_tab">
      <VitalsPanel />
    </PortalPage>
  );
}
