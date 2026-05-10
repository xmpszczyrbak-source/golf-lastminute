import { useState, useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { userApi } from '../api/client';

// Configure how notifications are handled in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge:  true,
  }),
});

// ── Push notification hook ────────────────────────────────────────────────
export function usePushNotifications() {
  const [expoPushToken, setExpoPushToken] = useState(null);
  const notificationListener = useRef();
  const responseListener = useRef();

  useEffect(() => {
    registerForPushAsync().then((token) => {
      if (token) setExpoPushToken(token);
    });

    // Fired when a notification is received in foreground
    notificationListener.current = Notifications.addNotificationReceivedListener(() => {
      // Could update badge count etc.
    });

    // Fired when user taps on a notification
    responseListener.current = Notifications.addNotificationResponseReceivedListener((response) => {
      const data = response.notification.request.content.data;
      // Navigation is handled by the app via linking
      if (data?.offerId) {
        // deeplink: golf-lastminute://offer/:id
      }
    });

    return () => {
      notificationListener.current?.remove();
      responseListener.current?.remove();
    };
  }, []);

  return { expoPushToken };
}

async function registerForPushAsync() {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('golf_offers', {
      name: 'Golf Last-Minute Angebote',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#22c55e',
    });
  }

  const { status: existing } = await Notifications.getPermissionsAsync();
  let finalStatus = existing;

  if (existing !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }
  if (finalStatus !== 'granted') return null;

  const tokenData = await Notifications.getExpoPushTokenAsync({
    projectId: process.env.EXPO_PUBLIC_PROJECT_ID,
  });

  const token = tokenData.data;

  // Register token with backend
  try {
    await userApi.registerPushToken(token, Platform.OS);
  } catch {}

  return token;
}

// ── Location hook ─────────────────────────────────────────────────────────
export function useLocation() {
  const [location, setLocation] = useState(null);
  const [error, setError]       = useState(null);
  const [loading, setLoading]   = useState(false);

  const requestLocation = async () => {
    setLoading(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setError('Standortzugriff verweigert');
        return null;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const coords = { lat: pos.coords.latitude, lng: pos.coords.longitude };
      setLocation(coords);

      // Update backend (non-blocking)
      userApi.updateLocation(coords.lat, coords.lng).catch(() => {});

      return coords;
    } catch (err) {
      setError('Standort konnte nicht ermittelt werden');
      return null;
    } finally {
      setLoading(false);
    }
  };

  return { location, error, loading, requestLocation };
}
