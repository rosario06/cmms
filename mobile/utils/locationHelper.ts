import * as Location from 'expo-location';

export interface GpsCoords {
  latitude: number;
  longitude: number;
  speedKmh?: number;
  heading?: number;
}

/**
 * Requests foreground location permission and returns current GPS coordinates.
 * Returns null if permission is denied or location services are unavailable.
 */
export async function getCurrentCoords(): Promise<GpsCoords | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== 'granted') {
      return null;
    }
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced
    });
    const speedMs = position.coords.speed;
    const speedKmh =
      typeof speedMs === 'number' && speedMs >= 0
        ? Math.round(speedMs * 3.6 * 10) / 10
        : undefined;
    const heading =
      typeof position.coords.heading === 'number' && position.coords.heading >= 0
        ? position.coords.heading
        : undefined;

    return {
      latitude: position.coords.latitude,
      longitude: position.coords.longitude,
      speedKmh,
      heading
    };
  } catch {
    return null;
  }
}
