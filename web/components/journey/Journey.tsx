'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import { SceneGuard, useDevice } from '../machine/Showroom';
import type { Trip } from './TrainScene';

const TrainScene = dynamic(() => import('./TrainScene'), { ssr: false });
type Stop = { id: string; name: string };

/** The railway at the bottom of the screen. The train follows the reader: each section on the page is one stop. */
export default function Journey({ stops }: { stops: Stop[] }) {
  const { has3D, calm, fail } = useDevice();
  const strip = useRef<HTMLDivElement>(null);
  const trip = useRef<Trip>({ at: 0, wake: () => {} });
  const [here, setHere] = useState(0);
  const [ready, setReady] = useState(false);
  const [names] = useState(() => stops.map((s) => s.name));
  useEffect(() => {
    const read = () => {
      const line = (innerHeight - (strip.current?.offsetHeight ?? 0)) * 0.45;
      let at = 0;
      stops.forEach(({ id }, i) => {
        const box = document.getElementById(id)?.getBoundingClientRect();
        if (!box || box.top > line) return;
        // Wait at the stop while it is being read, then travel near the end of the section.
        const f = Math.min(1, ((line - box.top) / box.height - 0.6) / 0.4);
        at = Math.min(stops.length - 1, i + (f > 0 && i < stops.length - 1 ? f * f * (3 - 2 * f) : 0));
      });
      trip.current.at = calm ? Math.round(at) : at;
      trip.current.wake();
      setHere(Math.round(at));
    };
    read();
    addEventListener('scroll', read, { passive: true });
    addEventListener('resize', read);
    return () => { removeEventListener('scroll', read); removeEventListener('resize', read); };
  }, [stops, calm, ready]);
  return (
    <div className="railway" ref={strip}>
      <nav aria-label="Stops">
        <ol>
          {stops.map((s, i) => <li key={s.id} data-passed={i <= here || undefined}><a href={`#${s.id}`} aria-current={i === here ? 'step' : undefined}>{s.name}</a></li>)}
        </ol>
      </nav>
      <div className="train" data-ready={ready || undefined} aria-hidden="true">
        {has3D && <SceneGuard onFail={fail}><TrainScene trip={trip} stops={names} calm={calm} onReady={() => setReady(true)} onLost={fail} /></SceneGuard>}
        {has3D === false && <Image src="/objects/train.webp" alt="" width={1400} height={480} />}
      </div>
    </div>
  );
}
