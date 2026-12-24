import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="wrap page prose">
      <h1>This page does not exist</h1>
      <p className="lead">The link may be old or typed wrong.</p>
      <p className="actions"><Link className="main" href="/roadmap">See all roles</Link><Link className="quiet" href="/learn">Find a skill</Link></p>
    </div>
  );
}
