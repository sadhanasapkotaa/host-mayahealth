import type { ConfigContext, ExpoConfig } from "expo/config";
import { expo } from "./app.json";
import { Colors } from "@mayahealth/theme/tokens";

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? expo.name,
  slug: config.slug ?? expo.slug,
  extra: {
    ...config.extra,
    apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL,
  },
  android: {
    ...config.android,
    adaptiveIcon: {
      ...config.android?.adaptiveIcon,
      backgroundColor: Colors.light.header,
    },
  },
  plugins: config.plugins?.map<NonNullable<ExpoConfig["plugins"]>[number]>(
    (plugin) =>
      Array.isArray(plugin) && plugin[0] === "expo-splash-screen"
        ? [
            plugin[0],
            { ...(plugin[1] as object), backgroundColor: Colors.light.header },
          ]
        : plugin,
  ),
});
