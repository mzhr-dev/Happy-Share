import { Fraunces_500Medium_Italic, Fraunces_600SemiBold } from "@expo-google-fonts/fraunces";
import { InstrumentSans_400Regular, InstrumentSans_500Medium, InstrumentSans_600SemiBold, InstrumentSans_700Bold } from "@expo-google-fonts/instrument-sans";
import { SplineSansMono_400Regular, SplineSansMono_500Medium, SplineSansMono_600SemiBold, SplineSansMono_700Bold } from "@expo-google-fonts/spline-sans-mono";
import { useFonts } from "expo-font";

/** In a browser the fonts are downloaded first. */
export function useAppFonts() {
  const [loaded, failed] = useFonts({
    InstrumentSans_400Regular,
    InstrumentSans_500Medium,
    InstrumentSans_600SemiBold,
    InstrumentSans_700Bold,
    SplineSansMono_400Regular,
    SplineSansMono_500Medium,
    SplineSansMono_600SemiBold,
    SplineSansMono_700Bold,
    Fraunces_500Medium_Italic,
    Fraunces_600SemiBold,
  });
  return loaded || failed !== null;
}
