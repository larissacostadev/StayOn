import { Platform, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';
import type { StreetMapProps } from './StreetMap';

/** Real street map (Apple Maps on iPhone, Google Maps on Android) in dark mode, with the route in the StayOn gradient. */
export const HAS_STREET_MAP = true;

const FROM = [0xff, 0xb3, 0x8a], TO = [0xe0, 0x45, 0x7e];
const mix = (k: number) => `#${FROM.map((a, i) => Math.round(a + (TO[i] - a) * k).toString(16).padStart(2, '0')).join('')}`;

// Dark Google style for Android (iOS uses the system dark map).
const DARK = [
  { elementType: 'geometry', stylers: [{ color: '#1f1a24' }] }, { elementType: 'labels.text.fill', stylers: [{ color: '#8e8396' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#1f1a24' }] }, { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#3a3342' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#1d3326' }] }, { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#17304a' }] },
  { featureType: 'poi', elementType: 'labels', stylers: [{ visibility: 'off' }] }, { featureType: 'transit', stylers: [{ visibility: 'off' }] },
];

export function StreetMap({ points, height, interactive }: StreetMapProps) {
  const coords = points.map((p) => ({ latitude: p.lat, longitude: p.lng }));
  const lats = points.map((p) => p.lat), lngs = points.map((p) => p.lng);
  const [a, b, c, d] = [Math.min(...lats), Math.max(...lats), Math.min(...lngs), Math.max(...lngs)];
  const region = { latitude: (a + b) / 2, longitude: (c + d) / 2, latitudeDelta: Math.max(0.004, (b - a) * 1.6), longitudeDelta: Math.max(0.004, (d - c) * 1.6) };
  const colors = coords.map((_, i) => mix(coords.length > 1 ? i / (coords.length - 1) : 0));
  const dot = (bg: string, ring: string) => <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: bg, borderWidth: 3, borderColor: ring }} />;
  return (
    <MapView
      style={{ height, width: '100%' }} region={region} userInterfaceStyle="dark" customMapStyle={Platform.OS === 'android' ? DARK : undefined}
      scrollEnabled={!!interactive} zoomEnabled={!!interactive} pitchEnabled={false} rotateEnabled={false} toolbarEnabled={false} liteMode={Platform.OS === 'android' && !interactive}
      showsPointsOfInterests={false} showsBuildings={false} showsCompass={false} pointerEvents={interactive ? 'auto' : 'none'}
    >
      <Polyline coordinates={coords} strokeColor="#1E1029" strokeWidth={9} lineCap="round" lineJoin="round" />
      <Polyline coordinates={coords} strokeColors={colors} strokeColor={mix(0.5)} strokeWidth={5} lineCap="round" lineJoin="round" />
      <Marker coordinate={coords[0]} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>{dot('#FFFFFF', '#8B4DFF')}</Marker>
      <Marker coordinate={coords[coords.length - 1]} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>{dot('#FF7A2F', '#FFFFFF')}</Marker>
    </MapView>
  );
}
