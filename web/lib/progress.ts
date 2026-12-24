'use client';
import { useSyncExternalStore } from 'react';

// Ticked topics per skill, kept only in this browser. A skill ticked in one role counts in every role.
export type Progress = Record<string, string[]>;
type SkillRef = { slug: string; topics: { id: string }[] };

const KEY = 'brandpulse-progress';
const EMPTY: Progress = {};
const listeners = new Set<() => void>();
let raw: string | null | undefined;
let value = EMPTY;

function read(): Progress {
  let stored: string | null = raw ?? null;
  try { stored = localStorage.getItem(KEY); } catch { /* storage is blocked: progress lasts until the page closes */ }
  if (stored !== raw) {
    raw = stored;
    value = EMPTY;
    try {
      const data = JSON.parse(stored ?? '{}');
      if (data && typeof data === 'object') value = Object.fromEntries(Object.entries(data).filter((e): e is [string, string[]] => Array.isArray(e[1])));
    } catch { /* unreadable: start again */ }
  }
  return value;
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  addEventListener('storage', listener);
  return () => { listeners.delete(listener); removeEventListener('storage', listener); };
}
function save(next: Progress) {
  value = next;
  raw = JSON.stringify(next);
  try { localStorage.setItem(KEY, raw); } catch { /* see read() */ }
  listeners.forEach((l) => l());
}

export const useProgress = () => useSyncExternalStore(subscribe, read, () => EMPTY);
export function setTopic(skill: string, topic: string, done: boolean) {
  const rest = (read()[skill] ?? []).filter((t) => t !== topic);
  save({ ...read(), [skill]: done ? [...rest, topic] : rest });
}
export const setSkill = (skill: SkillRef, done: boolean) => save({ ...read(), [skill.slug]: done ? skill.topics.map((t) => t.id) : [] });
export const clearProgress = () => save({});
/** Counts only topics that still exist, so edited content cannot break the total. */
export const doneCount = (p: Progress, skill: SkillRef) => skill.topics.filter((t) => p[skill.slug]?.includes(t.id)).length;
export const isDone = (p: Progress, skill: SkillRef) => doneCount(p, skill) === skill.topics.length;
