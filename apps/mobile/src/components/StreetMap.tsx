import type { ReactElement } from 'react';

export type StreetMapProps = { points: { lat: number; lng: number }[]; height: number; interactive?: boolean };
/** Web build: no native map; RouteMap keeps its drawn version. */
export const HAS_STREET_MAP = false;
export function StreetMap(_: StreetMapProps): ReactElement | null {
  return null;
}
