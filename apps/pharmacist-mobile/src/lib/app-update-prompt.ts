import { useEffect, useRef } from "react";
import { Alert, Platform } from "react-native";
import * as Updates from "expo-updates";
import { translateText } from "@/lib/language-context";

export function useAppUpdatePrompt(ready: boolean) {
  const checked = useRef(false);

  useEffect(() => {
    if (
      !ready ||
      checked.current ||
      Platform.OS === "web" ||
      !Updates.isEnabled
    ) {
      return;
    }

    checked.current = true;
    let cancelled = false;

    const checkForUpdate = async () => {
      try {
        const update = await Updates.checkForUpdateAsync();
        if (cancelled || !update.isAvailable) return;

        Alert.alert(
          translateText("common:app_update_available"),
          translateText("common:app_update_prompt"),
          [
            {
              text: translateText("common:app_update_later"),
              style: "cancel",
            },
            {
              text: translateText("common:app_update_now"),
              onPress: () => {
                void (async () => {
                  try {
                    const result = await Updates.fetchUpdateAsync();
                    if (result.isNew) await Updates.reloadAsync();
                  } catch (error) {
                    console.warn("Could not install app update:", error);
                    Alert.alert(
                      translateText("common:app_update_available"),
                      translateText("common:app_update_failed"),
                    );
                  }
                })();
              },
            },
          ],
          { cancelable: true },
        );
      } catch (error) {
        if (!cancelled) console.warn("Could not check for app updates:", error);
      }
    };

    void checkForUpdate();
    return () => {
      cancelled = true;
    };
  }, [ready]);
}
