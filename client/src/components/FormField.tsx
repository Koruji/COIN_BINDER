import { Image } from "expo-image";
import { ComponentRef, Ref, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, TextInputProps, View } from "react-native";

import { icons } from "@/constants/icons";
import { fonts, Palette, radii, useColors } from "@/constants/theme";
import { scaled, useScale } from "@/hooks/useScale";

type FormFieldProps = Omit<TextInputProps, "secureTextEntry" | "placeholder"> & {
  label: string;
  secret?: boolean;
  titled?: boolean;
  invalid?: boolean;
  ref?: Ref<ComponentRef<typeof TextInput>>;
};

function createStyles(scale: number, colors: Palette) {
  const s = (value: number) => scaled(value, scale);

  return StyleSheet.create({
    field: {
      height: s(40),
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.muted,
      borderRadius: s(radii.small),
    },
    invalid: {
      borderColor: colors.danger,
    },
    input: {
      flex: 1,
      minWidth: 0,
      height: "100%",
      paddingHorizontal: s(8),
      color: colors.text,
      fontFamily: fonts.titleRegular,
      fontSize: s(14),
    },
    title: {
      paddingHorizontal: s(2),
      paddingBottom: s(6),
      color: colors.secondaryText,
      fontFamily: fonts.monoRegular,
      fontSize: s(12),
    },
    toggle: {
      paddingHorizontal: s(10),
    },
    icon: {
      width: s(18),
      height: s(18),
    },
  });
}

export function FormField({
  label,
  secret = false,
  titled = false,
  invalid = false,
  ...inputProps
}: FormFieldProps) {
  const scale = useScale();
  const colors = useColors();
  const styles = useMemo(() => createStyles(scale, colors), [scale, colors]);
  const [revealed, setRevealed] = useState(false);

  const field = (
    <View style={[styles.field, invalid && styles.invalid]}>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        placeholder={titled ? undefined : label}
        placeholderTextColor={colors.muted}
        secureTextEntry={secret && !revealed}
        style={styles.input}
      />
      {secret ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={revealed ? "Masquer le mot de passe" : "Afficher le mot de passe"}
          onPress={() => setRevealed(!revealed)}
          hitSlop={8}
          style={styles.toggle}
        >
          <Image
            source={revealed ? icons.eye : icons.eyeClosed}
            tintColor={colors.muted}
            style={styles.icon}
          />
        </Pressable>
      ) : null}
    </View>
  );

  if (!titled) return field;

  return (
    <View>
      <Text style={styles.title}>{label}</Text>
      {field}
    </View>
  );
}
