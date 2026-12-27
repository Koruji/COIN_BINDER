import { ReactNode } from "react";
import { KeyboardAvoidingView, StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useBottomInset } from "@/hooks/useBottomInset";

type DialogAreaProps = {
  children: ReactNode;
};

const EDGE = 14;

export function DialogArea({ children }: DialogAreaProps) {
  const { top } = useSafeAreaInsets();
  const { inset, keyboardIncluded } = useBottomInset();

  return (
    <KeyboardAvoidingView testID="dialog-area" style={styles.fill} behavior="padding">
      <View
        testID="dialog-content"
        style={[
          styles.content,
          {
            paddingTop: Math.max(EDGE, top),
            paddingBottom: keyboardIncluded ? EDGE : Math.max(EDGE, inset),
          },
        ]}
      >
        {children}
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    paddingHorizontal: EDGE,
  },
});
