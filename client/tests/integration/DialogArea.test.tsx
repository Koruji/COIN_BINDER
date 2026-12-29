import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Keyboard, KeyboardEvent, Platform, Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import { DialogArea } from "@/components/DialogArea";

const listeners: Record<string, (event: KeyboardEvent | null) => void> = {};

function area(bottom: number) {
  return (
    <SafeAreaInsetsContext.Provider value={{ top: 33, right: 0, bottom, left: 0 }}>
      <DialogArea>
        <Text>Contenu</Text>
      </DialogArea>
    </SafeAreaInsetsContext.Provider>
  );
}

describe("[integration] DialogArea on Android", () => {
  beforeEach(() => {
    jest.replaceProperty(Platform, "OS", "android");
    jest.spyOn(Keyboard, "addListener").mockImplementation((name, listener) => {
      listeners[name] = listener as never;
      return { remove: jest.fn() } as never;
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  test("counts the keyboard only once when the safe area includes it", async () => {
    const { rerender } = await render(area(48));
    await fireEvent(screen.getByTestId("dialog-area"), "layout", {
      persist: jest.fn(),
      nativeEvent: { layout: { x: 0, y: 0, width: 384, height: 939 } },
    });

    expect(screen.getByTestId("dialog-content")).toHaveStyle({ paddingTop: 33, paddingBottom: 48 });

    await rerender(area(390));
    await act(async () =>
      listeners.keyboardDidShow({
        endCoordinates: { screenX: 0, screenY: 548, width: 384, height: 342 },
      } as KeyboardEvent),
    );

    await waitFor(() =>
      expect(screen.getByTestId("dialog-area")).toHaveStyle({ paddingBottom: 939 - 548 }),
    );
    expect(screen.getByTestId("dialog-content")).toHaveStyle({ paddingBottom: 14 });

    await rerender(area(48));
    await act(async () => listeners.keyboardDidHide(null));

    await waitFor(() =>
      expect(screen.getByTestId("dialog-area")).toHaveStyle({ paddingBottom: 0 }),
    );
    expect(screen.getByTestId("dialog-content")).toHaveStyle({ paddingBottom: 48 });
  });
});
