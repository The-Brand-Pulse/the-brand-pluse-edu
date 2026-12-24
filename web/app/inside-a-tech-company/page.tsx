import type { Metadata } from 'next';
import Link from 'next/link';
import { getSkill } from '@/content/skills';

export const metadata: Metadata = { title: 'Inside a tech company', description: 'What happens in a tech company, from the first customer call to a running product, and what to study for each step.' };

const steps: [string, string, string[]][] = [
  ['A customer asks for something', 'Sales and support teams talk to customers. They write every call, deal and problem in a CRM.', ['crm', 'industry']],
  ['Product decides what to build', 'A product manager or business analyst turns the request into clear requirements and puts the most useful work first.', ['product-strategy', 'prioritising']],
  ['The team plans in short rounds', 'Many teams use Scrum: they plan about two weeks of work, meet for a few minutes each day and show the result at the end.', ['agile', 'stakeholders']],
  ['Someone designs the system', 'An architect or senior engineer chooses the servers, databases and network, and explains the cost.', ['cloud-architecture', 'cloud-core']],
  ['Developers build it', 'Each person works on a small part. Another person reviews the code before it joins the main version.', ['git', 'apis']],
  ['QA tries to break it', 'Testers check the feature by hand, then write scripts that repeat the same checks every time the code changes.', ['testing-basics', 'browser-testing']],
  ['DevOps releases it', 'An automatic pipeline builds, tests and releases the software. If something fails, the team goes back to the last good version.', ['cicd', 'docker', 'monitoring']],
  ['Data shows if it worked', 'Data teams collect what happened, often in a platform such as Databricks, and show it in a dashboard.', ['databricks', 'sql', 'power-bi']],
];

export default function Company() {
  return (
    <div className="wrap page">
      <h1>What goes on inside a tech company</h1>
      <p className="lead">Follow one feature from a customer’s request to a running product. Each step links to what you can study for it.</p>
      <ol className="journey">
        {steps.map(([title, text, list]) => (
          <li key={title}>
            <h2>{title}</h2>
            <p>{text}</p>
            <p className="study">{list.map((s) => <Link key={s} href={`/learn/${s}`}>{getSkill(s)!.name}</Link>)}</p>
          </li>
        ))}
      </ol>
      <section className="prose">
        <h2>Leadership runs through all of it</h2>
        <p>Someone has to set the goal, share the work and help when people disagree. You can practise this in college projects, long before you have a title.</p>
        <p className="actions"><Link className="main" href="/learn/leadership">Study leadership</Link><Link className="quiet" href="/learn/industry">How tech companies work</Link></p>
        <p className="soft">Every company does this a little differently. In a startup, one person may do several of these jobs.</p>
      </section>
    </div>
  );
}
