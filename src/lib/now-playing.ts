import { useSyncExternalStore } from "react";

/** The novel episode playing site-wide. One player lives in the root layout so navigating never stops it. */
export type NowPlaying = { slug: string; index: number; epId: string; title: string; novelName: string } | null;

let state: NowPlaying = null;
let slot: HTMLElement | null = null;
const subs = new Set<() => void>();
const emit = () => subs.forEach((f) => f());
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f));

export const playEpisode = (next: NonNullable<NowPlaying>) => { state = next; emit(); };
export const stopPlayer = () => { state = null; emit(); };
export const getNowPlaying = () => state;
/** The novel page offers a box where the player docks; elsewhere it floats as a mini player. */
export const setPlayerSlot = (el: HTMLElement | null) => { if (slot !== el) { slot = el; emit(); } };

export const useNowPlaying = () => useSyncExternalStore(subscribe, () => state, () => null);
export const usePlayerSlot = () => useSyncExternalStore(subscribe, () => slot, () => null);
