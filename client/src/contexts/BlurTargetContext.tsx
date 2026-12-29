import { ComponentRef, createContext, RefObject, useContext } from "react";
import { View } from "react-native";

type BlurTarget = RefObject<ComponentRef<typeof View> | null>;

const BlurTargetContext = createContext<BlurTarget | undefined>(undefined);

export const BlurTargetProvider = BlurTargetContext.Provider;

export function useBlurTarget() {
  return useContext(BlurTargetContext);
}
