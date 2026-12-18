import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { fonts } from '@/theme/tokens';
import { useTheme } from '@/theme/ThemeProvider';
import { Radio } from './Controls';
import { Sheet } from './Feedback';
import { Icon } from './Icon';
import { T } from './Text';

/** Select field styled like the design's inputs; opens a bottom sheet with radio options. */
export function Select<K extends string>({ label, value, options, onChange }: { label: string; value: K; options: { key: K; label: string; sub?: string }[]; onChange: (k: K) => void }) {
  const t = useTheme();
  const [open, setOpen] = useState(false);
  const cur = options.find((o) => o.key === value);
  return (
    <View style={{ gap: 6 }}>
      <T style={{ fontFamily: fonts.semibold, fontSize: 13 }} tone="text2">{label}</T>
      <Pressable accessibilityRole="button" accessibilityLabel={`${label}: ${cur?.label ?? ''}`} onPress={() => setOpen(true)}
        style={{ height: 52, borderRadius: 16, backgroundColor: t.surface, borderWidth: 1, borderColor: t.borderStrong, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center' }}>
        <T style={{ flex: 1, fontSize: 16 }}>{cur?.label}</T>
        <Icon name="chev-d" size={20} color={t.muted} />
      </Pressable>
      <Sheet visible={open} onClose={() => setOpen(false)} title={label.toUpperCase()}>
        {options.map((o) => (
          <Pressable key={o.key} accessibilityRole="radio" accessibilityState={{ selected: o.key === value }} onPress={() => { onChange(o.key); setOpen(false); }}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, borderBottomWidth: 1, borderBottomColor: t.divider }}>
            <View style={{ flex: 1, gap: 1 }}>
              <T style={{ fontSize: 16, fontFamily: fonts.semibold }}>{o.label}</T>
              {o.sub ? <T v="caption" tone="muted">{o.sub}</T> : null}
            </View>
            <Radio on={o.key === value} />
          </Pressable>
        ))}
      </Sheet>
    </View>
  );
}
