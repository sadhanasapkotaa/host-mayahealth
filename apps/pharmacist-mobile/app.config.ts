import config from "./app.json";
import { Colors } from "@mayahealth/theme/tokens";

export default {
  ...config.expo,
  android: { ...config.expo.android, adaptiveIcon: { ...config.expo.android.adaptiveIcon, backgroundColor: Colors.light.header } },
  plugins: config.expo.plugins.map(plugin => Array.isArray(plugin) && plugin[0] === "expo-splash-screen" ? [plugin[0], { ...plugin[1] as object, backgroundColor: Colors.light.header }] : plugin),
};
