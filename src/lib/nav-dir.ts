/**
 * Which way the next page should slide in. Set just before a navigation starts
 * (a tap on a link, a swipe, the phone's back button) and read once the new
 * page is on screen.
 */
export type NavDir = "forward" | "back" | "left" | "right";

let pending: { dir: NavDir; at: number } | null = null;

export function setNavDir(dir: NavDir) {
  pending = { dir, at: Date.now() };
}

export function takeNavDir(): NavDir {
  const p = pending;
  pending = null;
  return p && Date.now() - p.at < 5000 ? p.dir : "forward";
}
