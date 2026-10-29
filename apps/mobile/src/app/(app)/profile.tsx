import { Redirect, type Href } from "expo-router";
export default function LegacyRoute() {
  return <Redirect href={"/(app)/more/profile" as Href} />;
}
