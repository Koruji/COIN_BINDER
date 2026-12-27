import { ReactNode } from "react";
import { StyleSheet, View } from "react-native";

import { useWideScreen, WIDE_CONTENT_WIDTH } from "@/hooks/useWideScreen";

type CardColumnsProps = {
  left: ReactNode;
  right: ReactNode;
};

export function CardColumns({ left, right }: CardColumnsProps) {
  const wide = useWideScreen();
  const column = wide ? styles.column : styles.stacked;

  return (
    <View testID="card-columns" style={[styles.container, wide && styles.row]}>
      <View style={column}>{left}</View>
      <View style={column}>{right}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
    maxWidth: WIDE_CONTENT_WIDTH,
    gap: 24,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 16,
  },
  column: {
    width: "50%",
    flexShrink: 1,
    minWidth: 0,
  },
  stacked: {
    width: "100%",
    alignItems: "center",
  },
});
