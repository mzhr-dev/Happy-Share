import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { StyleSheet, View } from "react-native";
import Animated, {
  Easing,
  runOnJS,
  useAnimatedProps,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from "react-native-reanimated";
import Svg, { Circle, G, Path } from "react-native-svg";
import { T } from "./text";

const APath = Animated.createAnimatedComponent(Path);
const ACircle = Animated.createAnimatedComponent(Circle);

/** Brand green on black, the same green as the app icon. */
const GREEN = "#14a800";
const BLACK = "#000000";
/** Each half of the nest is a quarter circle of radius 21. */
const HALF = (Math.PI * 21) / 2;

/**
 * The opening animation, played once when the app starts (about a second, so it never keeps anyone waiting): on a black screen
 * the nest weaves itself from the bottom out to both tips, the egg drops in
 * and settles with a small bounce, a soft ring spreads from it, the name
 * rises in, and the whole screen fades away into the app.
 */
export function Intro() {
  const reduce = useReducedMotion();
  const [done, setDone] = useState(false);

  const draw = useSharedValue(0); // 0 → 1: the nest arcs
  const egg = useSharedValue(0); // 0 → 1: the egg falls into place
  const ring = useSharedValue(0); // 0 → 1: the ripple
  const word = useSharedValue(0); // 0 → 1: the name
  const exit = useSharedValue(0); // 0 → 1: everything fades out

  useEffect(() => {
    const finish = () => setDone(true);
    if (reduce) {
      draw.value = 1;
      egg.value = 1;
      word.value = 1;
      exit.value = withDelay(250, withTiming(1, { duration: 200 }, (ok) => ok && runOnJS(finish)()));
      return;
    }
    draw.value = withDelay(40, withTiming(1, { duration: 420, easing: Easing.bezier(0.65, 0, 0.35, 1) }));
    egg.value = withDelay(260, withSpring(1, { damping: 11, stiffness: 280, mass: 0.6 }));
    ring.value = withDelay(430, withTiming(1, { duration: 480, easing: Easing.out(Easing.cubic) }));
    word.value = withDelay(420, withTiming(1, { duration: 280, easing: Easing.out(Easing.cubic) }));
    exit.value = withDelay(900, withTiming(1, { duration: 220, easing: Easing.in(Easing.quad) }, (ok) => ok && runOnJS(finish)()));
  }, [reduce]); // eslint-disable-line react-hooks/exhaustive-deps

  const leftArc = useAnimatedProps(() => ({ strokeDashoffset: HALF * (1 - draw.value), strokeOpacity: draw.value > 0.01 ? 1 : 0 }));
  const rightArc = useAnimatedProps(() => ({ strokeDashoffset: HALF * (1 - draw.value), strokeOpacity: draw.value > 0.01 ? 1 : 0 }));
  // The egg starts above the nest, small and clear, and lands at cy 32.5.
  const eggProps = useAnimatedProps(() => ({
    cy: 32.5 - 22 * (1 - egg.value),
    r: 8.5 * Math.min(1, 0.35 + 0.65 * egg.value),
    fillOpacity: Math.min(1, egg.value * 2.5),
  }));
  const ringProps = useAnimatedProps(() => ({
    r: 8.5 + 26 * ring.value,
    strokeOpacity: ring.value > 0 ? 0.55 * (1 - ring.value) : 0,
    strokeWidth: 2.2 * (1 - ring.value) + 0.4,
  }));

  const wordStyle = useAnimatedStyle(() => ({ opacity: word.value, transform: [{ translateY: 14 * (1 - word.value) }] }));
  const markStyle = useAnimatedStyle(() => ({ transform: [{ scale: 1 + 0.06 * exit.value }] }));
  const screenStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value }));

  if (done) return null;
  return (
    <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.screen, screenStyle]}>
      <StatusBar style="light" />
      <Animated.View style={[styles.center, markStyle]}>
        <Svg width={150} height={110} viewBox="0 6 64 47" style={{ overflow: "visible" }}>
          <G transform="translate(0 -4)">
            <ACircle cx={32} cy={32.5} fill="none" stroke={GREEN} animatedProps={ringProps} />
            {/* Both halves start at the bottom of the nest and grow out to the tips. */}
            <APath d="M32 48A21 21 0 0 1 11 27" fill="none" stroke={GREEN} strokeWidth={6.5} strokeLinecap="round" strokeDasharray={[HALF, HALF]} animatedProps={leftArc} />
            <APath d="M32 48A21 21 0 0 0 53 27" fill="none" stroke={GREEN} strokeWidth={6.5} strokeLinecap="round" strokeDasharray={[HALF, HALF]} animatedProps={rightArc} />
            <ACircle cx={32} fill={GREEN} animatedProps={eggProps} />
          </G>
        </Svg>
        <Animated.View style={wordStyle}>
          <T size={26} weight="600" color="#ffffff" ls={-0.02} center>
            Paynest
          </T>
        </Animated.View>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: BLACK, zIndex: 1000, elevation: 1000, alignItems: "center", justifyContent: "center" },
  center: { alignItems: "center", gap: 14, marginTop: -40 },
});

export const INTRO_BACKGROUND = BLACK;
