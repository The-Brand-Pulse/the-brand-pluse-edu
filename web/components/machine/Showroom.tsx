'use client';
import dynamic from 'next/dynamic';
import { Component, useEffect, useRef, useState, type ReactNode } from 'react';
import type { Turn } from './Scene';

export const Scene = dynamic(() => import('./Scene'), { ssr: false });

export class SceneGuard extends Component<{ onFail: () => void; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  componentDidCatch() { this.props.onFail(); }
  render() { return this.state.failed ? null : this.props.children; }
}

/** Is 3D possible and wanted on this device? null while unknown. */
export function useDevice() {
  const [state, setState] = useState<{ has3D: boolean | null; calm: boolean }>({ has3D: null, calm: false });
  useEffect(() => {
    let webgl = false;
    try { webgl = !!document.createElement('canvas').getContext('webgl2'); } catch { /* no 3D */ }
    const saver = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData === true;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const read = () => setState({ has3D: webgl && !saver, calm: reduce.matches });
    read();
    reduce.addEventListener('change', read);
    return () => reduce.removeEventListener('change', read);
  }, []);
  return { ...state, fail: () => setState((s) => ({ ...s, has3D: false })) };
}

/** Drag and arrow keys turn the object. Up and down swipes on a phone still scroll the page. */
export function useTurn() {
  const turn = useRef<Turn>({ yaw: 0, pitch: 0 });
  const [, refresh] = useState(0);
  const set = (next: Turn) => { turn.current = next; refresh((n) => n + 1); };
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const touch = e.pointerType === 'touch', id = e.pointerId;
    let { clientX: x, clientY: y } = e;
    const move = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      set({ yaw: turn.current.yaw + (m.clientX - x) * 0.008, pitch: touch ? 0 : Math.max(-0.5, Math.min(0.6, turn.current.pitch + (m.clientY - y) * 0.004)) });
      x = m.clientX; y = m.clientY;
    };
    const stop = (m: PointerEvent) => {
      if (m.pointerId !== id) return;
      removeEventListener('pointermove', move);
      removeEventListener('pointerup', stop);
      removeEventListener('pointercancel', stop);
    };
    addEventListener('pointermove', move);
    addEventListener('pointerup', stop);
    addEventListener('pointercancel', stop);
  };
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.target !== e.currentTarget) return;
    const step = { ArrowLeft: -0.3, ArrowRight: 0.3 }[e.key];
    if (!step) return;
    e.preventDefault();
    set({ ...turn.current, yaw: turn.current.yaw + step });
  };
  /** Back to the front, by the shortest way. */
  const reset = () => { const full = Math.PI * 2; turn.current = { yaw: Math.round(turn.current.yaw / full) * full, pitch: 0 }; };
  return { turn, handlers: { onPointerDown, onKeyDown }, reset };
}
