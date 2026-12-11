/**
 * One pop-up per app open. The streak pop-up, the weekly deals pop-up, the install banner and
 * the price alert banner all ask here first; whichever shows first keeps the slot and the rest
 * wait for the next open, so people never get a stack of overlays.
 */
/**
 * The very first open (welcome screen not seen yet on this device). That open is for the welcome
 * screen alone: no pop-up, banner or tip on top of it. They start from the next open.
 */
export const FIRST_OPEN = (() => { try { return !localStorage.getItem('noodle-welcome-seen'); } catch { return false; } })();
let owner: string | null = FIRST_OPEN ? 'welcome' : null;
export function claimPop(name: string) {
  if (owner && owner !== name) return false;
  owner = name;
  return true;
}
