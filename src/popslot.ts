/**
 * One pop-up per app open. The streak pop-up, the weekly deals pop-up, the install banner and
 * the price alert banner all ask here first; whichever shows first keeps the slot and the rest
 * wait for the next open, so people never get a stack of overlays.
 */
let owner: string | null = null;
export function claimPop(name: string) {
  if (owner && owner !== name) return false;
  owner = name;
  return true;
}
