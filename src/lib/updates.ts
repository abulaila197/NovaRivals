/** Web: no over-the-air updates (the app store builds use updates.native.ts). */
export type UpdateInfo = { enabled: boolean; channel: string; testFirst: boolean; id: string | null; runtime: string | null };
export async function updateInfo(): Promise<UpdateInfo> {
  return { enabled: false, channel: 'web', testFirst: false, id: null, runtime: null };
}
export async function setTestFirst(_on: boolean): Promise<void> {}
/** 'none' = already up to date, 'off' = updates not available here */
export async function checkNow(): Promise<'reloading' | 'none' | 'off' | 'error'> {
  return 'off';
}
export async function reloadApp(): Promise<void> {
  if (typeof window !== 'undefined') window.location.reload();
}
/** Web: nothing to check */
export function startQuietChecks(): void {}
