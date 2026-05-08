import { useEffect, useRef } from 'react';
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { doc, updateDoc } from 'firebase/firestore';
import { useRouter } from 'expo-router';
import { getDb } from '../services/firebase';

// ─── Foreground notification behaviour ───────────────────────────────────────
// Show alert + play sound even when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

// ─── Local workout reminder helpers (exported standalone) ────────────────────

const WORKOUT_REMINDER_ID = 'workout-reminder';

export async function scheduleWorkoutReminder(
  hour = 8,
  minute = 0,
): Promise<void> {
  // Cancel any existing daily reminder first
  try {
    await Notifications.cancelScheduledNotificationAsync(WORKOUT_REMINDER_ID);
  } catch {
    // ignore — may not exist yet
  }

  await Notifications.scheduleNotificationAsync({
    identifier: WORKOUT_REMINDER_ID,
    content: {
      title: '💪 Time to log your workout!',
      body: "Keep the streak going — log today's session.",
      data: { type: 'workout_remind' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DAILY,
      hour,
      minute,
    },
  });
}

export async function cancelWorkoutReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(WORKOUT_REMINDER_ID);
  } catch {
    // ignore
  }
}

// ─── Local photo reminder helpers (exported standalone) ──────────────────────

const PHOTO_REMINDER_ID = 'photo-reminder';

export async function schedulePhotoReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(PHOTO_REMINDER_ID);
  } catch {
    // ignore — may not exist yet
  }

  await Notifications.scheduleNotificationAsync({
    identifier: PHOTO_REMINDER_ID,
    content: {
      title: '📸 Progress check-in',
      body: 'Take a progress photo to track your journey!',
      data: { type: 'photo_remind' },
      sound: 'default',
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
      weekday: 1,  // Sunday
      hour: 9,
      minute: 0,
    },
  });
}

export async function cancelPhotoReminder(): Promise<void> {
  try {
    await Notifications.cancelScheduledNotificationAsync(PHOTO_REMINDER_ID);
  } catch {
    // ignore
  }
}

// ─── Main hook ────────────────────────────────────────────────────────────────

export function usePushNotifications(userId: string | undefined) {
  const router = useRouter();
  // Keep a ref to the response listener so we can clean it up
  const responseListenerRef = useRef<Notifications.Subscription | null>(null);

  useEffect(() => {
    if (!userId) return;

    let cancelled = false;

    async function register() {
      // Push tokens only work on physical devices
      if (!Device.isDevice) {
        console.warn(
          '[usePushNotifications] Skipping push registration — not a physical device.',
        );
        return;
      }

      // Request permissions
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== 'granted') {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== 'granted') {
        console.warn('[usePushNotifications] Push permission not granted.');
        return;
      }

      // Android: create a notification channel
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Default',
          importance: Notifications.AndroidImportance.MAX,
          sound: 'default',
          vibrationPattern: [0, 250, 250, 250],
          lightColor: '#059669',
        });
      }

      // Get the Expo push token
      const projectId =
        Constants.expoConfig?.extra?.eas?.projectId as string | undefined;

      if (!projectId) {
        console.warn(
          '[usePushNotifications] No EAS projectId found in app.json ' +
            '(extra.eas.projectId). Run `npx eas init` to generate one.',
        );
        // Continue anyway — token will still work for Expo Go testing
      }

      let token: string;
      try {
        const result = await Notifications.getExpoPushTokenAsync(
          projectId ? { projectId } : undefined,
        );
        token = result.data;
      } catch (err) {
        console.warn('[usePushNotifications] getExpoPushTokenAsync failed:', err);
        return;
      }

      if (cancelled) return;

      // Save token to Firestore (only if it changed)
      try {
        const db = getDb();
        await updateDoc(doc(db, 'users', userId!), { pushToken: token });
        console.log('[usePushNotifications] Token saved:', token);
      } catch (err) {
        console.warn('[usePushNotifications] Failed to save push token:', err);
      }
    }

    register();

    // ── Tap-to-navigate listener ──────────────────────────────────────────────
    responseListenerRef.current =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const data = response.notification.request.content.data as Record<
          string,
          string
        >;
        const type = data?.type;

        try {
          if (type === 'message' && data.conversationId) {
            router.push(
              `/(tabs)/messages/${data.conversationId}` as never,
            );
          } else if (type === 'coach_request') {
            router.push('/(tabs)/clients' as never);
          } else if (type === 'appointment') {
            router.push('/(tabs)/calendar' as never);
          } else if (type === 'workout_remind') {
            router.push('/(tabs)/workout/log' as never);
          } else if (type === 'invoice' && data.invoiceId) {
            router.push(
              `/(tabs)/payments/invoice/${data.invoiceId}` as never,
            );
          } else if (type === 'check_in') {
            router.push('/(tabs)/workout/check-in' as never);
          } else if (type === 'photo_remind') {
            router.push('/(tabs)/athlete-home' as never);
          }
        } catch (err) {
          console.warn('[usePushNotifications] Navigation error:', err);
        }
      });

    return () => {
      cancelled = true;
      if (responseListenerRef.current) {
        responseListenerRef.current.remove();
        responseListenerRef.current = null;
      }
    };
  }, [userId]);
}
