'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';

const links = [['/roadmap', 'Roadmap'], ['/learn', 'Skills'], ['/tools', 'Free tools'], ['/job-ready-pack', 'Job-Ready Pack'], ['/colleges', 'For colleges'], ['/about', 'About']];

export default function Header() {
  const path = usePathname();
  const [openOn, setOpenOn] = useState<string | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const open = openOn === path;
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpenOn(null); button.current?.focus(); } };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [open]);
  return (
    <header className="site-head">
      <a className="skip" href="#main">Skip to content</a>
      <Link className="wordmark" href="/"><svg viewBox="0 0 32 32" width="32" height="32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="var(--accent)" /><circle cx="16" cy="16" r="5.5" fill="var(--surface)" /></svg>BrandPulse Edu</Link>
      <button ref={button} className="menu" aria-expanded={open} aria-controls="site-nav" onClick={() => setOpenOn(open ? null : path)}>{open ? 'Close' : 'Menu'}</button>
      <nav id="site-nav" aria-label="Main" data-open={open || undefined}>
        {links.map(([href, label]) => <Link key={href} href={href} aria-current={path === href || path.startsWith(`${href}/`) ? 'page' : undefined}>{label}</Link>)}
        <Link className="main" href="/contact">Book a free call</Link>
      </nav>
    </header>
  );
}
