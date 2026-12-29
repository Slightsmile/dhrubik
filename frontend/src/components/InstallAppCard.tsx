"use client";

import { useState } from "react";
import { Bell, BellRing, Download, MoreVertical, Share, Smartphone, SquarePlus } from "lucide-react";
import { Button, Card } from "@/components/ui";
import { useInstallPrompt } from "@/lib/useInstallPrompt";
import { useNotifications } from "@/lib/useNotifications";
import { useLang } from "@/lib/i18n";

/**
 * Dashboard card: install the web app on this device, then allow notifications.
 * Renders nothing when there is nothing to offer (unsupported browser).
 */
export function InstallAppCard() {
  const { lang } = useLang();
  const bn = lang === "bn";
  const t = (b: string, e: string) => (bn ? b : e);
  const { state, promptInstall } = useInstallPrompt();
  const notifications = useNotifications();
  const [installing, setInstalling] = useState(false);
  const [enabling, setEnabling] = useState(false);

  const install = state;
  const installed = install.kind === "standalone";
  const canPrompt = install.kind === "promptable";
  // Step-by-step guidance for browsers without an install dialog (iOS, Firefox, Safari).
  const guide: "ios" | "other" | null = install.kind === "manual" && !install.canPrompt ? (install.ios ? "ios" : "other") : null;
  const canNotify = notifications.supported && notifications.status?.enabled !== false;

  // Nothing to do on a browser that can neither install nor notify.
  if (!installed && !canPrompt && !guide && !(notifications.supported && notifications.status?.enabled)) return null;
  if (installed && !canNotify) return null;

  const notificationsOn = notifications.status?.subscribed && notifications.permission === "granted";

  async function onInstall() {
    setInstalling(true);
    try {
      // Installing implies the user wants notifications: ask right after they accept.
      const accepted = await promptInstall();
      if (accepted) await onEnableNotifications();
    } finally {
      setInstalling(false);
    }
  }

  async function onEnableNotifications() {
    setEnabling(true);
    try {
      await notifications.enable();
    } finally {
      setEnabling(false);
    }
  }

  return (
    <Card className="flex flex-col gap-4 p-5 md:p-6" data-testid="install-app-card">
      <div className="flex items-start gap-3">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-deep">
          {installed ? <Bell className="size-5" aria-hidden /> : <Smartphone className="size-5" aria-hidden />}
        </span>
        <div className="min-w-0">
          <h2 className="text-lg font-semibold tracking-tight">{installed ? t("কোনো পরীক্ষা মিস করবেন না", "Never miss an exam") : t("Dhrubik সঙ্গে নিয়ে চলুন", "Take Dhrubik with you")}</h2>
          <p className="mt-1 text-sm text-ink-soft">
            {installed
              ? t("কিছু নজর দেওয়ার মতো হলে এই ডিভাইসে পুশ নোটিফিকেশন পাবেন।", "Get a push notification on this device when something needs your attention.")
              : t("হোম স্ক্রিনে ইনস্টল করে পূর্ণ স্ক্রিনে ব্যবহার করুন, তারপর নোটিফিকেশন চালু করুন।", "Install it on your home screen for a full-screen app, then allow notifications.")}
          </p>
        </div>
      </div>

      {!installed && canPrompt && (
        <div>
          <Button onClick={() => void onInstall()} loading={installing}>
            <Download className="size-4" aria-hidden /> {t("অ্যাপ ইনস্টল করুন", "Install app")}
          </Button>
        </div>
      )}

      {!installed && guide && (
        <ol className="flex flex-col gap-2 rounded-field border border-line bg-paper p-4 text-sm">
          {guide === "ios" ? (
            <>
              <li className="flex items-center gap-2">
                <Share className="size-4 shrink-0 text-muted" aria-hidden />
                <span>{t("Safari-তে শেয়ার বাটনে ট্যাপ করুন।", "Tap the Share button in Safari.")}</span>
              </li>
              <li className="flex items-center gap-2">
                <SquarePlus className="size-4 shrink-0 text-muted" aria-hidden />
                <span>{t("“Add to Home Screen” বেছে নিয়ে “Add” চাপুন।", "Choose “Add to Home Screen”, then “Add”.")}</span>
              </li>
              <li className="flex items-start gap-2 text-muted">
                <Bell className="mt-0.5 size-4 shrink-0" aria-hidden />
                <span>{t("হোম স্ক্রিন থেকে খুলে সেখানে নোটিফিকেশন চালু করুন।", "Open it from the home screen and turn on notifications there.")}</span>
              </li>
            </>
          ) : (
            <>
              <li className="flex items-start gap-2">
                <MoreVertical className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <span>{t("ব্রাউজারের মেনু খুলুন।", "Open the browser menu.")}</span>
              </li>
              <li className="flex items-start gap-2">
                <SquarePlus className="mt-0.5 size-4 shrink-0 text-muted" aria-hidden />
                <span>{t("“Install app” বা “Add to Home Screen” বেছে নিন।", "Choose “Install app” or “Add to Home Screen”.")}</span>
              </li>
            </>
          )}
        </ol>
      )}

      {canNotify && (
        <div className="flex flex-col gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <p className="flex items-center gap-2 text-sm font-medium">
              {notificationsOn ? <BellRing className="size-4 text-brand-deep" aria-hidden /> : <Bell className="size-4 text-muted" aria-hidden />}
              {notificationsOn ? t("নোটিফিকেশন চালু আছে", "Notifications are on") : t("নোটিফিকেশন চালু করুন", "Allow notifications")}
            </p>
            {notificationsOn ? (
              <p className="mt-0.5 text-sm text-muted">{t("এই ডিভাইসে নোটিফিকেশন পাবেন।", "You'll be notified on this device.")}</p>
            ) : (
              <p className="mt-0.5 text-sm text-muted">{t("শুধু জরুরি বিষয়ে — কখনো মার্কেটিং নয়।", "Only for things you'd want to know about — never marketing.")}</p>
            )}
          </div>
          <div className="flex shrink-0 flex-wrap gap-2">
            {notificationsOn ? (
              <>
                <Button variant="secondary" size="sm" loading={enabling} onClick={() => void notifications.sendTest()}>
                  {t("পরীক্ষামূলক নোটিফিকেশন পাঠান", "Send a test notification")}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => void notifications.disable()}>
                  {t("বন্ধ করুন", "Turn off")}
                </Button>
              </>
            ) : (
              <Button size="sm" loading={enabling} onClick={() => void onEnableNotifications()}>
                {t("অনুমতি দিন", "Allow")}
              </Button>
            )}
          </div>
        </div>
      )}

      {!canNotify && notifications.status?.enabled === false && (
        <p className="text-sm text-muted">{t("সার্ভারে এখনো পুশ নোটিফিকেশন চালু হয়নি।", "Push notifications aren't configured on the server yet.")}</p>
      )}

      {notifications.error && <p className="text-sm text-cherry">{notifications.error}</p>}
    </Card>
  );
}
