import { Image } from "expo-image";
import { View } from "react-native";
import { useSession } from "@/lib/session";
import { useTheme } from "@/lib/theme";
import { T } from "./text";

/** Your sign-in photo (for example from Google), or your initials when there isn't one. */
export function ProfilePhoto({ name, size = 36 }: { name: string; size?: number }) {
  const t = useTheme();
  const { photo } = useSession();
  if (photo) return <Image source={photo} style={{ width: size, height: size, borderRadius: size / 2 }} />;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join("");
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.credit100, alignItems: "center", justifyContent: "center" }}>
      <T size={Math.round(size * 0.38)} weight="600" color={t.credit800} ls={0}>
        {initials || "?"}
      </T>
    </View>
  );
}
