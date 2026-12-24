import Image from 'next/image';
import { people } from '@/content/people';

export default function People() {
  return (
    <ul className="people">
      {people.map((p) => (
        <li key={p.name}>
          {p.photo ? <Image className="face" src={p.photo} alt={p.name} width={160} height={160} /> : <span className="face" aria-hidden="true">{p.name[0]}</span>}
          <div>
            <h3>{p.name}</h3>
            <p className="soft">{p.role}</p>
            <p>{p.about}</p>
            <p>Teaches {p.teaches}.</p>
            <p className="person-links">{p.links.map(([label, url]) => <a key={label} href={url} target="_blank" rel="noreferrer" aria-label={`${p.name} on ${label}`}>{label}</a>)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
