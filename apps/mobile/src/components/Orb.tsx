import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useId, useState } from 'react';
import { Animated, Easing } from 'react-native';
import Svg, { Circle, Defs, Ellipse, RadialGradient, Stop } from 'react-native-svg';
import { brand } from '@/theme/tokens';

export type OrbMode = 'listening' | 'thinking' | 'speaking' | 'idle';

const loop = (v: Animated.Value, to: number, ms: number, easing = Easing.inOut(Easing.sin)) =>
  Animated.loop(Animated.sequence([
    Animated.timing(v, { toValue: to, duration: ms, easing, useNativeDriver: true }),
    Animated.timing(v, { toValue: 0, duration: ms, easing, useNativeDriver: true }),
  ]));

/** A soft blob: a circle whose color fades out to the edge. */
function Blob({ g, cx, cy, r, color, o = 1, name }: { g: (n: string) => string; cx: number; cy: number; r: number; color: string; o?: number; name: string }) {
  return (
    <>
      <Defs>
        <RadialGradient id={g(name)} cx="50%" cy="50%" r="50%">
          <Stop offset="0" stopColor={color} stopOpacity={o} />
          <Stop offset="0.55" stopColor={color} stopOpacity={o * 0.55} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </RadialGradient>
      </Defs>
      <Circle cx={cx} cy={cy} r={r} fill={`url(#${g(name)})`} />
    </>
  );
}

/**
 * The On "voice orb": a floating sphere in the theme's colors. It floats all the time, follows the
 * microphone while listening (`level`, 0–1), swirls faster while thinking and breathes while speaking.
 */
export function Orb({ size = 200, mode, level }: { size?: number; mode: OrbMode; level?: Animated.Value }) {
  const float = useState(() => new Animated.Value(0))[0];
  const spin = useState(() => new Animated.Value(0))[0];
  const breathe = useState(() => new Animated.Value(0))[0];
  const zero = useState(() => new Animated.Value(0))[0];
  const mic = level ?? zero;

  useEffect(() => {
    const f = loop(float, 1, 2600);
    f.start();
    return () => f.stop();
  }, [float]);

  useEffect(() => {
    spin.setValue(0);
    const s = Animated.loop(Animated.timing(spin, { toValue: 1, duration: mode === 'thinking' ? 2200 : 9000, easing: Easing.linear, useNativeDriver: true }));
    const b = loop(breathe, 1, mode === 'speaking' ? 420 : mode === 'thinking' ? 700 : 1800);
    s.start(); b.start();
    return () => { s.stop(); b.stop(); };
  }, [mode, spin, breathe]);

  const translateY = float.interpolate({ inputRange: [0, 1], outputRange: [-9, 9] });
  const rotate = spin.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });
  const counter = spin.interpolate({ inputRange: [0, 1], outputRange: ['360deg', '0deg'] });
  const breath = breathe.interpolate({ inputRange: [0, 1], outputRange: [1, mode === 'speaking' ? 1.07 : 1.03] });
  const voice = mic.interpolate({ inputRange: [0, 1], outputRange: [1, 1.14] });
  const stretchX = mic.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 1.04, 0.98] });
  const stretchY = mic.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.97, 1.05] });
  const glow = Animated.add(breathe.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.6] }), mic.interpolate({ inputRange: [0, 1], outputRange: [0, 0.35] }));
  const halo = Animated.add(breath, mic.interpolate({ inputRange: [0, 1], outputRange: [0, 0.25] }));
  const box = size * 1.6;
  const id = useId().replace(/[^a-zA-Z0-9]/g, '');
  const g = (n: string) => `${n}${id}`;
  const layer = { position: 'absolute' as const, width: size, height: size };

  return (
    <Animated.View style={{ width: box, height: box, alignItems: 'center', justifyContent: 'center', transform: [{ translateY }] }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {/* soft glow around the sphere */}
      <Animated.View style={{ position: 'absolute', width: box, height: box, opacity: glow, transform: [{ scale: halo }] }}>
        <Svg width={box} height={box} viewBox="0 0 160 160">
          <Blob g={g} name="g1" cx={80} cy={78} r={80} color={brand.blobViolet} o={0.9} />
          <Blob g={g} name="g2" cx={92} cy={92} r={58} color={brand.blobOrange} o={0.6} />
        </Svg>
      </Animated.View>

      <Animated.View style={{ width: size, height: size, borderRadius: size / 2, overflow: 'hidden', transform: [{ scale: Animated.multiply(breath, voice) }, { scaleX: stretchX }, { scaleY: stretchY }] }}>
        <LinearGradient colors={brand.aurora} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={layer} />
        {/* colors swirling inside, in two directions */}
        <Animated.View style={[layer, { transform: [{ rotate }] }]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Blob g={g} name="b1" cx={28} cy={70} r={42} color={brand.blobOrange} o={0.95} />
            <Blob g={g} name="b2" cx={74} cy={22} r={36} color={brand.sunrise} o={0.7} />
          </Svg>
        </Animated.View>
        <Animated.View style={[layer, { transform: [{ rotate: counter }] }]}>
          <Svg width={size} height={size} viewBox="0 0 100 100">
            <Blob g={g} name="b3" cx={78} cy={62} r={44} color={brand.blobViolet} o={0.95} />
            <Blob g={g} name="b4" cx={40} cy={30} r={30} color={brand.auroraMid} o={0.8} />
            <Blob g={g} name="b5" cx={55} cy={92} r={34} color={brand.deep} o={0.9} />
          </Svg>
        </Animated.View>
        {/* light and shade, fixed, so it reads as a glassy sphere */}
        <Svg width={size} height={size} viewBox="0 0 100 100" style={layer}>
          <Defs>
            <RadialGradient id={g('shade')} cx="38%" cy="32%" r="72%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="0.7" stopColor="#1A0B33" stopOpacity={0.12} />
              <Stop offset="1" stopColor="#12062A" stopOpacity={0.55} />
            </RadialGradient>
            <RadialGradient id={g('hi')} cx="50%" cy="50%" r="50%">
              <Stop offset="0" stopColor="#FFFFFF" stopOpacity={0.85} />
              <Stop offset="1" stopColor="#FFFFFF" stopOpacity={0} />
            </RadialGradient>
            <RadialGradient id={g('rim')} cx="50%" cy="50%" r="50%">
              <Stop offset="0.86" stopColor="#FFFFFF" stopOpacity={0} />
              <Stop offset="1" stopColor="#FFE2CC" stopOpacity={0.35} />
            </RadialGradient>
          </Defs>
          <Circle cx={50} cy={50} r={50} fill={`url(#${g('shade')})`} />
          <Circle cx={50} cy={50} r={50} fill={`url(#${g('rim')})`} />
          <Ellipse cx={34} cy={26} rx={20} ry={12} fill={`url(#${g('hi')})`} transform="rotate(-30 34 26)" />
        </Svg>
      </Animated.View>
    </Animated.View>
  );
}
