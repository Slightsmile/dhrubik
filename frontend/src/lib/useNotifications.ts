"use client";

import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";

export interface NotificationStatus {
  /** false when the backend has no VAPID keys configured. */
  enabled: boolean;
  /** Server's public VAPID key, needed to create a push subscription. */
  vapidPublicKey: string | null;
  /** Devices this user has registered (phones, laptops…). */
  devices: number;
  /** Whether *this* device is one of them. */
  subscribed: boolean;
}

interface PushSubscriptionJSON {
  endpoint: string;
  keys: { p256dh: string; auth: string };
}

function base64ToBytes(base64: string): Uint8Array {
  const raw = atob(base64.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/**
 * Push-notification state for the current device. Push needs a service worker,
 * so nothing happens in a browser without one.
 */
export function useNotifications() {
  const [status, setStatus] = useState<NotificationStatus | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>(() =>
    typeof Notification === "undefined" ? "denied" : Notification.permission,
  );
  const [error, setError] = useState<string | null>(null);
  const supported = typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && typeof Notification !== "undefined";

  const reload = useCallback((): Promise<void> => {
    const failed = (err: unknown) => setError(err instanceof Error ? err.message : "Could not check notifications");
    return api
      .get<Omit<NotificationStatus, "subscribed">>("/notifications/status")
      .then(
        // Only the device itself knows its own push endpoint, so "subscribed" is decided here.
        (remote) =>
          (supported && remote.enabled ? getDeviceSubscription() : Promise.resolve(null)).then(
            (sub) => {
              setStatus({ ...remote, subscribed: !!sub });
              setError(null);
            },
            failed,
          ),
        failed,
      );
  }, [supported]);

  useEffect(() => {
    void reload();
  }, [reload]);

  /** Ask the browser for permission, then register this device with the backend. */
  const enable = useCallback(async (): Promise<boolean> => {
    setError(null);
    if (!supported) {
      setError("This browser can't receive push notifications.");
      return false;
    }
    try {
      const current = status ?? (await api.get<NotificationStatus>("/notifications/status"));
      if (!current.enabled || !current.vapidPublicKey) {
        setError("Push notifications aren't configured on the server yet.");
        return false;
      }

      const result = await Notification.requestPermission();
      setPermission(result);
      if (result !== "granted") {
        setError(result === "denied" ? "Notifications are blocked. Allow them in your browser settings." : "Notifications were not allowed.");
        return false;
      }

      const registration = await navigator.serviceWorker.ready;
      await api.post("/notifications/subscribe", await subscribeDevice(registration, current.vapidPublicKey));
      await reload();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not turn on notifications");
      return false;
    }
  }, [supported, status, reload]);

  const disable = useCallback(async () => {
    setError(null);
    try {
      const sub = await getDeviceSubscription();
      // Tells the push service to stop, then removes it from the device.
      await sub?.unsubscribe();
      if (sub) await api.delete(`/notifications/subscription?endpoint=${encodeURIComponent(sub.endpoint)}`);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not turn off notifications");
    }
  }, [reload]);

  const sendTest = useCallback(async () => {
    setError(null);
    try {
      await api.post("/notifications/test");
    } catch (err) {
      setError(err instanceof Error ? err.message : "The test notification could not be sent");
    }
  }, []);

  // Refresh the device flag when the tab becomes visible again (permission may have changed).
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void reload();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [reload]);

  return { status, permission, error, supported, enable, disable, sendTest, clearError: () => setError(null) };
}

/** The push subscription registered in this browser, if any. */
async function getDeviceSubscription(): Promise<PushSubscription | null> {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
}

/** Create (or reuse) the push subscription for this device. */
async function subscribeDevice(registration: ServiceWorkerRegistration, vapidPublicKey: string): Promise<{ endpoint: string; keys: { p256dh: string; auth: string } }> {
  const existing = await registration.pushManager.getSubscription();
  const sub =
    existing ??
    (await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: base64ToBytes(vapidPublicKey).buffer as ArrayBuffer,
    }));
  const json = sub.toJSON() as PushSubscriptionJSON;
  return { endpoint: json.endpoint, keys: json.keys };
}
