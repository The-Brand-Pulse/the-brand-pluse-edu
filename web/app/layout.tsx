import type { Metadata, Viewport } from 'next';
import { Fraunces, Inter } from 'next/font/google';
import Link from 'next/link';
import Header from '@/components/Header';
import { contactEmail, roles } from '@/content/roles';
import './globals.css';

const inter = Inter({ variable: '--font-body', subsets: ['latin'] });
const fraunces = Fraunces({ variable: '--font-head', subsets: ['latin'] });

export const metadata: Metadata = {
  title: { default: 'BrandPulse Edu: know what to study, get ready to apply', template: '%s | BrandPulse Edu' },
  description: `Free roadmaps for ${roles.length} tech jobs, topics in study order, and help with your portfolio, resume and LinkedIn.`,
};
export const viewport: Viewport = { themeColor: '#f7f5f0', viewportFit: 'cover' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${inter.variable} ${fraunces.variable}`} data-scroll-behavior="smooth">
      <body>
        <Header />
        <main id="main">{children}</main>
        <footer className="site-foot"><div className="foot-wrap">
          <div>
            <p className="wordmark">BrandPulse Edu</p>
            <p>Made by Varad, Abhijeet and Atharva for students at small colleges in India.</p>
          </div>
          <nav aria-label="Footer">
            <Link href="/roadmap">Roadmap</Link><Link href="/learn">Skills</Link><Link href="/tools">Free tools</Link><Link href="/job-ready-pack">Job-Ready Pack</Link><Link href="/colleges">For colleges</Link><Link href="/about">About</Link><Link href="/contact">Contact</Link><Link href="/privacy">Privacy</Link><Link href="/terms">Terms and refunds</Link>
          </nav>
          <p className="reach">
            <a href={`mailto:${contactEmail}`}>{contactEmail}</a>
            <a href="https://www.instagram.com/the_brandpulse" target="_blank" rel="noreferrer">Instagram</a>
            <a href="https://thebrandpulse.vercel.app/" target="_blank" rel="noreferrer">BrandPulse for businesses</a>
          </p>
        </div></footer>
      </body>
    </html>
  );
}
