'use client';
import { useState } from 'react';
import { clearProgress, useProgress } from '@/lib/progress';

export default function ClearProgress() {
  const count = Object.values(useProgress()).reduce((n, t) => n + t.length, 0);
  const [ask, setAsk] = useState(false);
  if (!count) return <p>You have no saved progress in this browser.</p>;
  return ask
    ? <p className="actions"><button className="main" onClick={() => { clearProgress(); setAsk(false); }}>Yes, delete {count} ticked topics</button><button className="quiet" onClick={() => setAsk(false)}>Keep my progress</button></p>
    : <p className="actions"><button className="quiet" onClick={() => setAsk(true)}>Delete my progress</button></p>;
}
