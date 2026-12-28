import { File, Paths } from "expo-file-system";
import { isAvailableAsync, shareAsync } from "expo-sharing";

export async function saveJson(name: string, content: string): Promise<void> {
  if (!(await isAvailableAsync())) {
    throw new Error("Sharing is not available on this device");
  }

  const file = new File(Paths.cache, name);
  await file.write(content);
  await shareAsync(file.uri, { mimeType: "application/json", UTI: "public.json" });
}
