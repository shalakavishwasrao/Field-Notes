import * as Location from 'expo-location';
import { VisitLocation } from '../types';

export async function captureVisitLocation(): Promise<VisitLocation | null> {
  const permission = await Location.requestForegroundPermissionsAsync();
  if (!permission.granted) return null;

  const current = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.Balanced,
  });
  return {
    latitude: current.coords.latitude,
    longitude: current.coords.longitude,
    capturedAt: Date.now(),
  };
}
