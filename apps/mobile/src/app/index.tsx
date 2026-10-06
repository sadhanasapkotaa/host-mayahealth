import { getSession } from "@/lib/auth-storage";
import { customerSessionStore } from "@/lib/session-store";
import { Redirect } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, View } from "react-native";
import { Colors } from "@/constants/theme";

const palette = Colors.light;

export default function Index() {
  const [ready, setReady] = useState(false);
  const [authenticated, setAuthenticated] = useState(false);

  useEffect(() => {
    let active = true;

    getSession()
      .then((session) => {
        if (!active) return;
        customerSessionStore.getState().setUser(session?.member ?? null);
        setAuthenticated(Boolean(session));
      })
      .catch(() => {
        if (!active) return;
        customerSessionStore.getState().setUser(null);
        setAuthenticated(false);
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (!ready) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={palette.accent} />
      </View>
    );
  }
  return <Redirect href={authenticated ? "/(app)" : "/(auth)/login"} />;
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.header,
  },
});
