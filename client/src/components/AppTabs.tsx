import { BlurTargetView } from "expo-blur";
import { Tabs, TabList, TabSlot, TabTrigger } from "expo-router/ui";
import { ComponentRef, useRef } from "react";
import { StyleSheet, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { NavTab } from "@/components/NavTab";
import { navIcons } from "@/constants/icons";
import { useColors } from "@/constants/theme";
import { BlurTargetProvider } from "@/contexts/BlurTargetContext";
import { useBottomInset } from "@/hooks/useBottomInset";
import { useSideNav } from "@/hooks/useSideNav";

type AppTabsProps = {
  hasHousehold?: boolean;
};

const STRIP_SIZE = 24;

export function AppTabs({ hasHousehold = false }: AppTabsProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { inset: bottomInset } = useBottomInset();
  const side = useSideNav();
  const blurTarget = useRef<ComponentRef<typeof View>>(null);

  return (
    <BlurTargetProvider value={blurTarget}>
      <BlurTargetView ref={blurTarget} style={styles.root}>
        <Tabs
          style={[side ? styles.sideRoot : styles.bottomRoot, { backgroundColor: colors.background }]}
        >
          <TabSlot style={styles.slot} />
          <TabList style={side ? styles.sideList : styles.bottomList}>
            <TabTrigger name="home" href="/" asChild>
              <NavTab label="Menu" icon={navIcons.home} side={side} />
            </TabTrigger>
            <TabTrigger name="history" href="/history" asChild>
              <NavTab label="Historique" icon={navIcons.history} side={side} />
            </TabTrigger>
            {hasHousehold ? (
              <TabTrigger name="household" href="/household" asChild>
                <NavTab label="Gestionnaire du foyer" icon={navIcons.household} side={side} />
              </TabTrigger>
            ) : null}
            <TabTrigger name="settings" href="/settings" asChild>
              <NavTab label="Paramètres" icon={navIcons.settings} side={side} />
            </TabTrigger>
          </TabList>
          <View
            testID="nav-strip"
            style={[
              side
                ? [styles.sideStrip, { width: STRIP_SIZE + insets.right }]
                : [styles.bottomStrip, { height: Math.max(STRIP_SIZE, bottomInset) }],
              { backgroundColor: colors.text },
            ]}
          />
        </Tabs>
      </BlurTargetView>
    </BlurTargetProvider>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  bottomRoot: {
    flex: 1,
    flexDirection: "column",
  },
  sideRoot: {
    flex: 1,
    flexDirection: "row",
  },
  slot: {
    flexGrow: 1,
    flexShrink: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 0,
  },
  bottomList: {
    height: 60,
    alignItems: "flex-end",
    gap: 4,
    paddingHorizontal: 4,
  },
  sideList: {
    width: 80,
    zIndex: 2,
    flexDirection: "column",
    alignItems: "flex-end",
    justifyContent: "center",
    gap: 4,
  },
  bottomStrip: {
    marginTop: -1,
  },
  sideStrip: {
    marginLeft: -1,
  },
});
