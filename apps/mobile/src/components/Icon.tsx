import { createContext, useContext } from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { ICONS, type IconName } from './icons.data';
import { brand } from '@/theme/tokens';

export type { IconName };

/** Default icon color for what sits inside it: white on the colored gradients, ink elsewhere. */
export const IconColor = createContext<string | null>(null);

export function Icon({ name, size = 24, color, strokeWidth = 2, fill = 'none' }: { name: IconName; size?: number; color?: string; strokeWidth?: number; fill?: string }) {
  const fallback = useContext(IconColor);
  color = color ?? fallback ?? brand.cacauText;
  const els = ICONS[name] as readonly (readonly (string | number)[])[];
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={fill} stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
      {els.map((e, i) => {
        if (e[0] === 'p') return <Path key={i} d={e[1] as string} />;
        if (e[0] === 'c') return <Circle key={i} cx={e[1] as number} cy={e[2] as number} r={e[3] as number} />;
        return <Rect key={i} x={e[1] as number} y={e[2] as number} width={e[3] as number} height={e[4] as number} rx={e[5] as number} />;
      })}
    </Svg>
  );
}

/** Activity type → icon and Portuguese label. */
export const ACTIVITY: Record<string, { icon: IconName; label: string }> = {
  run: { icon: 'run', label: 'Corrida' }, walk: { icon: 'walk', label: 'Caminhada' }, bike: { icon: 'bike', label: 'Bike' }, gym: { icon: 'dumbbell', label: 'Musculação' },
  functional: { icon: 'kettle', label: 'Funcional' }, hyrox: { icon: 'zap', label: 'Hyrox' }, swim: { icon: 'swim', label: 'Natação' }, yoga: { icon: 'yoga', label: 'Yoga' }, other: { icon: 'plus', label: 'Outro' },
};
