"use client";
import { useEffect, useState } from "react";

export default function Quiz() {
  const [topics, setTopics] = useState<any[] | null>(null);
  const [topic, setTopic] = useState("");
  const [mcqs, setMcqs] = useState<any[]>([]);
  const [picked, setPicked] = useState<Record<number, number>>({});

  useEffect(() => { fetch("/api/quiz").then((r) => r.json()).then(setTopics).catch(() => setTopics([])); }, []);

  async function open(t: string) {
    setTopic(t); setPicked({}); setMcqs([]);
    if (t) setMcqs(await (await fetch("/api/quiz?topic=" + encodeURIComponent(t))).json());
  }

  const answer = (q: any) => q.bookAnswer ?? q.aiAnswer;
  const done = Object.keys(picked).length;
  const score = mcqs.filter((q) => picked[q.id] === answer(q)).length;

  return (
    <>
      <h1>English</h1>
      <select value={topic} onChange={(e) => open(e.target.value)} aria-label="Topic">
        <option value="">Topic বেছে নিন</option>
        {topics?.map((t) => <option key={t.topic} value={t.topic}>{t.topic} ({t._count})</option>)}
      </select>
      {topics?.length === 0 && <p>এখনো কোনো প্রশ্ন publish হয়নি। Admin থেকে PDF যোগ করুন।</p>}
      {topic && <p className="score">Score: {score} / {done} (মোট {mcqs.length})</p>}
      {mcqs.map((q, n) => (
        <section className="q" key={q.id}>
          <b>{n + 1}. {q.question}</b>
          {q.options.map((o: string, i: number) => {
            const p = picked[q.id];
            const state = p === undefined ? "" : i === answer(q) ? "right" : i === p ? "wrong" : "";
            return (
              <button key={i} className={"opt " + state}
                onClick={() => p === undefined && setPicked({ ...picked, [q.id]: i })}>
                <span className="bubble">{String.fromCharCode(97 + i)}</span>{o}
              </button>
            );
          })}
        </section>
      ))}
    </>
  );
}
