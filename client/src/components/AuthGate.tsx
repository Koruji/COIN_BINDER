import { StyleSheet, View } from "react-native";

import { AppTabs } from "@/components/AppTabs";
import { DataUnavailable } from "@/components/DataUnavailable";
import { LaunchScreen } from "@/components/LaunchScreen";
import { LoginScreen } from "@/components/LoginScreen";
import { useColors } from "@/constants/theme";
import { useAuth } from "@/contexts/AuthContext";

export function AuthGate() {
  const { state, retry } = useAuth();
  const colors = useColors();

  switch (state.status) {
    case "loading":
      return <LaunchScreen />;
    case "anonymous":
      return <LoginScreen />;
    case "unavailable":
      return (
        <View style={[styles.unavailable, { backgroundColor: colors.background }]}>
          <DataUnavailable error={state.error} onRetry={retry} />
        </View>
      );
    case "authenticated":
      return <AppTabs hasHousehold={false} />;
  }
}

const styles = StyleSheet.create({
  unavailable: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
  },
});
