import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, Animated, ScrollView, View, type ScrollViewInstance } from 'react-native';
import { brand } from '@/theme/tokens';

const MAX = 110;      // furthest the content follows the finger
const TRIGGER = 64;   // pull this far and let go to refresh
const HOLD = 52;      // where the content waits while it loads
const MIN_SPIN = 600; // the spinner shows at least this long, so the refresh is visible

/**
 * Pull to refresh for the web app (installed from Safari): React Native's RefreshControl does nothing
 * in the browser. Pull down at the top of the screen and let go: the page reloads its data for real
 * (`onRefresh`), with a spinner at the top until `refreshing` is false again.
 */
const settle = (pull: Animated.Value, to: number) => Animated.timing(pull, { toValue: to, duration: 180, useNativeDriver: false }).start();

export function WebPullScroll({ children, onRefresh, refreshing }: { children: ReactNode; onRefresh: () => void; refreshing: boolean }) {
  const ref = useRef<ScrollViewInstance>(null);
  const [pull] = useState(() => new Animated.Value(0));
  const [spinning, setSpinning] = useState(false);
  const refresh = useRef(onRefresh);
  useEffect(() => { refresh.current = onRefresh; }, [onRefresh]);
  const spin = useRef({ on: false, since: 0, sawLoading: false });


  useEffect(() => {
    const node = (ref.current as unknown as { getScrollableNode?: () => HTMLElement } | null)?.getScrollableNode?.();
    if (!node) return;
    let startY = 0, tracking = false, dist = 0;
    const down = (e: TouchEvent) => {
      if (spin.current.on || node.scrollTop > 0 || e.touches.length !== 1) { tracking = false; return; }
      startY = e.touches[0]!.clientY; tracking = true; dist = 0;
    };
    const move = (e: TouchEvent) => {
      if (!tracking) return;
      const dy = e.touches[0]!.clientY - startY;
      if (dy <= 0 || node.scrollTop > 0) { if (dist) { dist = 0; pull.setValue(0); } if (dy < 0) tracking = false; return; }
      e.preventDefault(); // the page itself must not bounce while the spinner is pulled
      dist = Math.min(MAX, dy * 0.5);
      pull.setValue(dist);
    };
    const up = () => {
      if (!tracking) return;
      tracking = false;
      if (dist >= TRIGGER) {
        spin.current = { on: true, since: Date.now(), sawLoading: false };
        setSpinning(true);
        settle(pull, HOLD);
        refresh.current();
      } else settle(pull, 0);
      dist = 0;
    };
    node.addEventListener('touchstart', down, { passive: true });
    node.addEventListener('touchmove', move, { passive: false });
    node.addEventListener('touchend', up);
    node.addEventListener('touchcancel', up);
    return () => {
      node.removeEventListener('touchstart', down);
      node.removeEventListener('touchmove', move);
      node.removeEventListener('touchend', up);
      node.removeEventListener('touchcancel', up);
    };
  }, [pull]);

  // Ends when the data finished loading (or after a safety limit), never before MIN_SPIN.
  useEffect(() => {
    if (!spinning) return;
    if (refreshing) { spin.current.sawLoading = true; }
    const s = spin.current;
    const wait = refreshing ? 15_000 : Math.max(0, MIN_SPIN - (Date.now() - s.since)) + (s.sawLoading ? 0 : 400);
    const id = setTimeout(() => { spin.current.on = false; setSpinning(false); settle(pull, 0); }, wait);
    return () => clearTimeout(id);
  }, [spinning, refreshing, pull]);

  return (
    <View style={{ flex: 1 }}>
      <Animated.View pointerEvents="none" accessibilityElementsHidden={!spinning} accessibilityLabel={spinning ? 'Atualizando' : undefined}
        style={{ position: 'absolute', top: 0, left: 0, right: 0, alignItems: 'center', zIndex: 2,
          opacity: pull.interpolate({ inputRange: [0, TRIGGER * 0.4, TRIGGER], outputRange: [0, 0.5, 1], extrapolate: 'clamp' }),
          transform: [{ translateY: pull.interpolate({ inputRange: [0, HOLD], outputRange: [-36, 12], extrapolateRight: 'clamp' }) }] }}>
        <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FFFFFF',
          shadowColor: brand.deep, shadowOpacity: 0.18, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } }}>
          <ActivityIndicator size="small" color={brand.brasaSolid} />
        </View>
      </Animated.View>
      <Animated.View style={{ flex: 1, transform: [{ translateY: pull }] }}>
        <ScrollView ref={ref} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>{children}</ScrollView>
      </Animated.View>
    </View>
  );
}
