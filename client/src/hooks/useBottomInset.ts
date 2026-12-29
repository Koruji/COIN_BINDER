import { useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const MAX_SYSTEM_BAR = 100;

export function useBottomInset() {
  const { bottom } = useSafeAreaInsets();
  const keyboardIncluded = bottom > MAX_SYSTEM_BAR;
  const [inset, setInset] = useState(keyboardIncluded ? 0 : bottom);

  if (!keyboardIncluded && bottom !== inset) {
    setInset(bottom);
  }

  return { inset, keyboardIncluded };
}
