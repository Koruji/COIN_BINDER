import { useMemo } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { CoinLoader } from "@/components/CoinLoader";
import { Message } from "@/components/Message";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { useDelayedFlag } from "@/hooks/useDelayedFlag";
import { scaled, useScale } from "@/hooks/useScale";

type ConfirmDialogProps = {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  busyLabel: string;
  busy?: boolean;
  error?: string | null;
  onConfirm: () => void;
  onCancel: () => void;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    overlay: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 24,
      backgroundColor: "rgba(46, 38, 24, 0.4)",
    },
    dialog: {
      width: "100%",
      maxWidth: 400,
      gap: s(12),
      padding: s(16),
      backgroundColor: colors.card,
      borderRadius: s(radii.large),
    },
    title: {
      color: colors.text,
      fontFamily: fonts.title,
      fontSize: s(16),
    },
    message: {
      color: colors.text,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    actions: {
      flexDirection: "row",
      justifyContent: "flex-end",
      gap: s(8),
    },
    button: {
      minWidth: s(100),
      height: s(38),
      paddingHorizontal: s(14),
      flexDirection: "row",
      gap: s(8),
      alignItems: "center",
      justifyContent: "center",
      borderRadius: s(radii.small),
    },
    cancel: {
      borderWidth: 1,
      borderColor: colors.border,
    },
    cancelText: {
      color: colors.text,
      fontFamily: fonts.monoSemiBold,
      fontSize: s(12),
    },
    confirm: {
      backgroundColor: colors.danger,
    },
    confirmText: {
      color: colors.onColor,
      fontFamily: fonts.monoBold,
      fontSize: s(12),
    },
    disabled: {
      opacity: 0.5,
    },
  });
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  busyLabel,
  busy = false,
  error,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const showBusy = useDelayedFlag(busy);

  function cancel() {
    if (!busy) onCancel();
  }

  if (!visible) {
    return null;
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={cancel}>
      <View style={styles.overlay}>
        <View style={styles.dialog} accessibilityViewIsModal>
          <Text style={styles.title}>{title}</Text>
          <Text style={styles.message}>{message}</Text>
          {error ? <Message text={error} /> : null}
          <View style={styles.actions}>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={cancel}
              style={[styles.button, styles.cancel, showBusy && styles.disabled]}
            >
              <Text style={styles.cancelText}>Annuler</Text>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ disabled: busy }}
              disabled={busy}
              onPress={onConfirm}
              style={[styles.button, styles.confirm]}
            >
              {showBusy ? <CoinLoader size={28} /> : null}
              <Text style={styles.confirmText}>{showBusy ? busyLabel : confirmLabel}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}
