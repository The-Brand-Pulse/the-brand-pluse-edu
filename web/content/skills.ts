import 'server-only';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { roles } from './roles';

export type Topic = { id: string; name: string; study: string[] };
export type Skill = { slug: string; name: string; why: string; project: string; link: { label: string; url: string }; topics: Topic[] };

const slugify = (text: string) => text.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Reads content/skills/*.txt. The format is explained in content/HOW-TO-EDIT.md. */
function load(): Map<string, Skill> {
  const folder = join(process.cwd(), 'content/skills');
  const all = new Map<string, Skill>();
  for (const file of readdirSync(folder).filter((f) => f.endsWith('.txt')).sort()) {
    for (const block of readFileSync(join(folder, file), 'utf8').split(/^## /m).slice(1)) {
      const [head, ...lines] = block.trim().split('\n');
      const [slug, name] = head.split(' | ').map((s) => s.trim());
      const field = (key: string) => {
        const line = lines.find((l) => l.startsWith(`${key}: `));
        if (!line) throw new Error(`${file}: "${slug}" has no ${key} line`);
        return line.slice(key.length + 2).trim();
      };
      const topics = lines.filter((l) => l.startsWith('- ')).map((l) => {
        const cut = l.indexOf(': ');
        if (cut < 0) throw new Error(`${file}: "${slug}" has a topic without study points: ${l}`);
        const topic = l.slice(2, cut);
        return { id: slugify(topic), name: topic, study: l.slice(cut + 2).split(';').map((s) => s.trim()).filter(Boolean) };
      });
      if (new Set(topics.map((t) => t.id)).size !== topics.length) throw new Error(`${file}: "${slug}" has two topics with the same name`);
      if (all.has(slug)) throw new Error(`${file}: "${slug}" appears twice`);
      const [label, url] = field('link').split(' | ');
      all.set(slug, { slug, name, why: field('why'), project: field('project'), link: { label, url }, topics });
    }
  }
  for (const role of roles) for (const s of role.skills) if (!all.has(s)) throw new Error(`Role "${role.slug}" uses the unknown skill "${s}"`);
  return all;
}

const library = load();
export const skills = [...library.values()];
export const getSkill = (slug: string) => library.get(slug);
export const rolesUsing = (slug: string) => roles.filter((r) => r.skills.includes(slug));
export const topicCount = skills.reduce((n, s) => n + s.topics.length, 0);
