/**
 * Runtime switches an admin can change without a redeploy. Values live in
 * the `app_settings` table so every API instance sees the same state.
 */
import { prisma } from "../lib/prisma";

export const AI_ENABLED_SETTING_KEY = "ai_enabled";

/** AI is enabled unless an admin explicitly turns it off. */
export async function getAiEnabled(): Promise<boolean> {
  const setting = await prisma.appSetting.findUnique({
    where: { key: AI_ENABLED_SETTING_KEY },
  });
  return setting?.value !== "false";
}

export async function setAiEnabled(enabled: boolean): Promise<boolean> {
  const value = enabled ? "true" : "false";
  await prisma.appSetting.upsert({
    where: { key: AI_ENABLED_SETTING_KEY },
    create: { key: AI_ENABLED_SETTING_KEY, value },
    update: { value },
  });
  return enabled;
}
