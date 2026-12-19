import * as Sharing from "expo-sharing";
import { Platform, Share } from "react-native";
import { captureRef } from "react-native-view-shot";
import type { RefObject } from "react";
import type { HostInstance } from "react-native";

/** Shares a view as a PNG picture (receipt, letter); falls back to text where pictures can't be shared. */
export async function sharePicture(ref: RefObject<HostInstance | null>, fallbackText: string, title: string) {
  try {
    if (Platform.OS !== "web" && ref.current && (await Sharing.isAvailableAsync())) {
      const uri = await captureRef(ref, { format: "png", quality: 1, result: "tmpfile" });
      await Sharing.shareAsync(uri, { mimeType: "image/png", dialogTitle: title, UTI: "public.png" });
      return;
    }
  } catch {
    // fall through to text
  }
  await shareText(fallbackText);
}

export async function shareText(message: string) {
  try {
    await Share.share({ message });
  } catch {
    // dismissed
  }
}
