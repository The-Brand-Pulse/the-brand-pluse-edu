'use client';
import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import type { Role } from '@/content/roles';
import { Scene, SceneGuard, useDevice, useTurn } from './Showroom';

type Item = Pick<Role, 'slug' | 'name' | 'object'> & { skills: string[] };

/** Choose a role and see its object. */
export default function RoadmapStage({ roles, start }: { roles: Item[]; start: string }) {
  const { has3D, calm, fail } = useDevice();
  const { turn, handlers, reset } = useTurn();
  const [slug, setSlug] = useState(start);
  const [ready, setReady] = useState<string | null>(null);
  const picker = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const strip = picker.current, chosen = strip?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (strip && chosen) strip.scrollLeft = chosen.offsetLeft - (strip.clientWidth - chosen.offsetWidth) / 2;
  }, []);
  const role = roles.find((r) => r.slug === slug)!;
  return (
    <section className="hero">
      <div className="hero-text">
        <h1>Pick a tech job. See everything it takes.</h1>
        <p>Each role is a 3D object made of its skills. Open a part to get the topics to study, in the right order.</p>
        <Link className="main" href={`/roadmap/${slug}`}>Open {role.name}</Link>
      </div>
      <div className="hero-object">
        <div className="canvas" data-ready={ready === slug || undefined} role="group" tabIndex={0} aria-label={`3D model of ${role.object}. Use the left and right arrow keys to turn it.`} {...handlers}>
          {has3D && <SceneGuard onFail={fail}><Scene role={slug} mode="show" apart={false} calm={calm} turn={turn} onReady={() => setReady(slug)} onLost={fail} /></SceneGuard>}
        </div>
        {(!has3D || !ready) && <Image className="poster" src={`/objects/${slug}.webp`} alt="" width={1000} height={760} preload />}
        <p className="hero-caption" aria-live="polite"><b>{role.name}</b> {role.skills.join(', ')}</p>
      </div>
      <div className="picker" ref={picker} role="group" aria-label="Choose a role">
        {roles.map((r) => (
          <button key={r.slug} aria-pressed={r.slug === slug} onClick={() => { reset(); setSlug(r.slug); }}>
            <Image src={`/objects/${r.slug}.webp`} alt="" width={120} height={91} sizes="120px" />{r.name}
          </button>
        ))}
      </div>
    </section>
  );
}
