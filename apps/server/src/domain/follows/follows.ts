/**
 * Pure follow-state rules, kept free of I/O so the module layer performs all
 * effects. The follow toggle is a simple inversion.
 */
export function computeFollowToggle(currentFollowing: boolean): {
  nextFollowing: boolean;
} {
  return { nextFollowing: !currentFollowing };
}
