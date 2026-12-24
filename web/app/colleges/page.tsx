import type { Metadata } from 'next';
import Link from 'next/link';
import { contactEmail } from '@/content/roles';

export const metadata: Metadata = { title: 'Sessions for colleges', description: 'Practical sessions on AI, Python, Excel, SQL, cloud, testing and how tech companies work, for college students.' };

const mail = `mailto:${contactEmail}?subject=${encodeURIComponent('College session')}&body=${encodeURIComponent('College and city:\nDepartment and year:\nNumber of students:\nTopic:\nPossible dates:\n')}`;
const topics = [
  ['Varad', [['python', 'Python'], ['git', 'Git and GitHub'], ['prompting', 'Working with AI models'], ['automation', 'Automation']]],
  ['Abhijeet', [['industry', 'How tech companies work'], ['leadership', 'Leadership'], ['databricks', 'Databricks'], ['cloud-architecture', 'Cloud architecture'], ['crm', 'CRM'], ['agile', 'Product and Scrum'], ['browser-testing', 'QA test automation'], ['cicd', 'DevOps']]],
  ['Atharva', [['excel', 'Excel'], ['sql', 'SQL'], ['power-bi', 'Power BI']]],
] as const;

export default function Colleges() {
  return (
    <div className="wrap page prose">
      <h1>Bring a practical session to your college</h1>
      <p className="lead">Students work on their own laptops and leave with something they made.</p>
      <h2>Who teaches what</h2>
      <dl className="teach">
        {topics.map(([name, list]) => <div key={name}><dt>{name}</dt><dd>{list.map(([slug, label]) => <Link key={slug} href={`/learn/${slug}`}>{label}</Link>)}</dd></div>)}
      </dl>
      <p>Each topic links to its study list, so you can see what a session can cover and students can carry on after it.</p>
      <h2>What we need from the college</h2>
      <ul>
        <li>A room with a projector and power points</li>
        <li>Internet for the students</li>
        <li>A teacher or student who helps us plan the day</li>
      </ul>
      <h2>Plan a session</h2>
      <p>Tell us the department, the number of students and the topic. We will reply with a plan and the cost.</p>
      <p className="actions"><a className="main" href={mail}>Write to us</a></p>
      <p className="soft">This opens your email app. You can also write to {contactEmail}.</p>
    </div>
  );
}
