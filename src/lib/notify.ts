/** Web: no phone reminders (the app store builds use notify.native.ts). */
export type Reminder = { id: string; at: number; title: string; body: string };
export const notifyAvailable = () => false;
export async function askNotify(): Promise<boolean> { return false; }
export async function scheduleReminders(_list: Reminder[]): Promise<void> {}
export async function clearReminders(): Promise<void> {}
