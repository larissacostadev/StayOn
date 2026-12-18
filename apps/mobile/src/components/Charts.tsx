import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Defs, G, Line, LinearGradient, Path, Rect, Stop, Text as SvgText } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeProvider';
import { HAS_STREET_MAP, StreetMap } from './StreetMap';
import { alpha, brand } from '@/theme/tokens';

/** Bar chart with values on top (design: "barras com valor em cima"). */
export function Bars({ values, labels, height = 120, highlight, label }: { values: number[]; labels: string[]; height?: number; highlight?: number[]; label: string }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const n = values.length;
  const max = Math.max(1, ...values);
  const gap = 8;
  const bw = w ? (w - gap * (n - 1)) / n : 0;
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={label}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs>
            <LinearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={brand.sunrise} /><Stop offset="1" stopColor={brand.heroAccent} /></LinearGradient>
            <LinearGradient id="bh" x1="0" y1="0" x2="0" y2="1"><Stop offset="0" stopColor={brand.accent} /><Stop offset="1" stopColor={brand.violet} /></LinearGradient>
          </Defs>
          {values.map((v, i) => {
            const full = height - 40;
            const bh = Math.max(bw, full * (v / max));
            const x = i * (bw + gap); const y = height - 18 - bh;
            const hi = !!highlight && highlight.includes(i);
            const rx = Math.min(bw / 2, 14);
            return (
              <G key={i}>
                <Rect x={x} y={height - 18 - full} width={bw} height={full} rx={rx} fill={t.mode === 'dark' ? 'rgba(255,255,255,0.06)' : alpha(brand.cacauText, 0.05)} />
                {v > 0 ? <Rect x={x} y={y} width={bw} height={bh} rx={rx} fill={hi ? 'url(#bh)' : 'url(#bg)'} /> : null}
                {v > 0 && <SvgText x={x + bw / 2} y={y - 6} fontSize={11} fontWeight="600" fill={t.text} textAnchor="middle">{String(v)}</SvgText>}
                <SvgText x={x + bw / 2} y={height - 3} fontSize={10} fontWeight={hi ? '700' : '400'} fill={hi ? t.text : t.muted} textAnchor="middle">{labels[i]}</SvgText>
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

type Series = { values: (number | null)[]; color: string; dashed?: boolean };

/** Line chart with light grid and last point marked. */
export function LineChart({ series, xLabels, height = 160, min, max, ticks = 4, fmt = (v: number) => String(Math.round(v)), label }: {
  series: Series[]; xLabels?: string[]; height?: number; min?: number; max?: number; ticks?: number; fmt?: (v: number) => string; label: string;
}) {
  const t = useTheme();
  const [w, setW] = useState(0);
  const all = series.flatMap((s) => s.values.filter((v): v is number => v != null));
  if (!all.length) return null;
  const lo = min ?? Math.min(...all), hi = max ?? Math.max(...all);
  const span = hi - lo || 1;
  const pl = 36, pr = 8, pt = 8, pb = 22;
  const W = w - pl - pr, H = height - pt - pb;
  const n = Math.max(...series.map((s) => s.values.length));
  const X = (i: number) => pl + (n <= 1 ? W / 2 : (W * i) / (n - 1));
  const Y = (v: number) => pt + H * (1 - (v - lo) / span);
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} accessible accessibilityLabel={label}>
      {w > 0 && (
        <Svg width={w} height={height}>
          {Array.from({ length: ticks + 1 }, (_, k) => {
            const v = lo + (span * k) / ticks;
            return (
              <G key={k}>
                <Line x1={pl} x2={w - pr} y1={Y(v)} y2={Y(v)} stroke={t.divider} strokeWidth={1} />
                <SvgText x={pl - 6} y={Y(v) + 4} fontSize={10} fill={t.muted} textAnchor="end">{fmt(v)}</SvgText>
              </G>
            );
          })}
          {xLabels?.map((l, i) => l ? <SvgText key={i} x={X(i)} y={height - 4} fontSize={10} fill={t.muted} textAnchor="middle">{l}</SvgText> : null)}
          {series.map((s, si) => {
            const pts = s.values.map((v, i) => (v == null ? null : [X(i), Y(v)] as const)).filter(Boolean) as (readonly [number, number])[];
            if (!pts.length) return null;
            const d = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
            const [lx, ly] = pts[pts.length - 1];
            return (
              <G key={si}>
                <Path d={d} fill="none" stroke={s.color} strokeWidth={3} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={s.dashed ? '4 4' : undefined} />
                <Circle cx={lx} cy={ly} r={4.5} fill={t.surface} stroke={s.color} strokeWidth={2.5} />
              </G>
            );
          })}
        </Svg>
      )}
    </View>
  );
}

export function Spark({ values, color, width = 60, height = 24 }: { values: number[]; color: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const lo = Math.min(...values), hi = Math.max(...values);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${(2 + ((width - 6) * i) / (values.length - 1)).toFixed(1)} ${(3 + (height - 6) * (1 - (v - lo) / (hi - lo || 1))).toFixed(1)}`).join(' ');
  return <Svg width={width} height={height}><Path d={d} fill="none" stroke={color} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" /></Svg>;
}

/**
 * Route drawing. With real GPS points it draws the actual path; without them it draws the
 * StayOn abstract street pattern (no fake route) and an optional message.
 */
export function RouteMap({ height = 170, points, dark, radius = 18, label = 'Mapa do percurso' }: { height?: number; points?: { lat: number; lng: number }[]; dark?: boolean; radius?: number; label?: string }) {
  const t = useTheme();
  const [w, setW] = useState(0);
  // On the phone a route with GPS points is shown on a real street map.
  if (HAS_STREET_MAP && points && points.length > 1) {
    return <View style={{ height, borderRadius: radius, overflow: 'hidden', backgroundColor: '#1f1a24' }} accessible accessibilityLabel={label}><StreetMap points={points} height={height} /></View>;
  }
  const isDark = dark ?? t.mode === 'dark';
  const bg = isDark ? brand.darkSurface : brand.mapLight, st = isDark ? brand.darkBorder : brand.mapLightStreet, park = isDark ? brand.mapDarkPark : brand.lavender3;
  let path = '';
  let start: [number, number] | null = null, end: [number, number] | null = null;
  if (w && points && points.length > 1) {
    const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
    const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
    const pad = 18;
    const sx = (w - pad * 2) / (d - c || 1e-5), sy = (height - pad * 2) / (b - a || 1e-5);
    const s = Math.min(sx, sy);
    const ox = (w - (d - c) * s) / 2, oy = (height - (b - a) * s) / 2;
    const P = (p: { lat: number; lng: number }) => [ox + (p.lng - c) * s, height - (oy + (p.lat - a) * s)] as [number, number];
    const xy = points.map(P);
    path = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join(' ');
    start = xy[0]; end = xy[xy.length - 1];
  }
  return (
    <View onLayout={(e) => setW(e.nativeEvent.layout.width)} style={{ height, borderRadius: radius, overflow: 'hidden', backgroundColor: bg }} accessible accessibilityLabel={label}>
      {w > 0 && (
        <Svg width={w} height={height}>
          <Defs><LinearGradient id="rt" x1="0" y1="1" x2="1" y2="0"><Stop offset="0" stopColor={brand.heroAccent} /><Stop offset="1" stopColor={brand.brasaSolid} /></LinearGradient></Defs>
          <Rect x={w * 0.3} y={height * 0.45} width={w * 0.26} height={height * 0.42} rx={14} fill={park} />
          {[1, 2, 3, 4, 5].map((k) => <Line key={`v${k}`} x1={(w * k) / 6 + (k % 2) * 9} y1={0} x2={(w * k) / 6 + (k % 2) * 9 - 14} y2={height} stroke={st} strokeWidth={7} />)}
          {[1, 2, 3].map((k) => <Line key={`h${k}`} x1={0} y1={(height * k) / 4 - (k % 2) * 6} x2={w} y2={(height * k) / 4 - (k % 2) * 6 + 10} stroke={st} strokeWidth={6} />)}
          {path ? <Path d={path} fill="none" stroke="url(#rt)" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" /> : null}
          {start && <Circle cx={start[0]} cy={start[1]} r={6} fill="#FFFFFF" stroke={brand.accent} strokeWidth={3} />}
          {end && <Circle cx={end[0]} cy={end[1]} r={6} fill={brand.brasaSolid} stroke="#FFFFFF" strokeWidth={3} />}
        </Svg>
      )}
    </View>
  );
}
