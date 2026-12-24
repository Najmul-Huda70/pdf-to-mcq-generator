"use client";
import { useEffect, useState } from "react";

type Topic = { topic: string; _count: number };
type Mcq = { id: number; question: string; options: string[]; bookAnswer: number | null; aiAnswer: number | null };

const bangla: Record<string, string> = {
  "Parts of Speech": "পদ প্রকরণ", Tense: "কাল ও ক্রিয়ার রূপ", "Voice Change": "বাচ্য পরিবর্তন",
  Narration: "উক্তি পরিবর্তন", Prepositions: "পদান্বয়ী অব্যয়", "Synonyms & Antonyms": "সমার্থক ও বিপরীত শব্দ",
  "Idioms & Phrases": "বাগধারা ও বাক্যাংশ", "Sentence Correction": "বাক্য সংশোধন", Spelling: "সঠিক বানান",
  Spellings: "সঠিক বানান", Vocabulary: "শব্দভাণ্ডার", Grammar: "ব্যাকরণ",
};
const letter = (i: number) => String.fromCharCode(65 + i);
const Stats = ({ items }: { items: [number, string][] }) => (
  <div className="stats">{items.map(([n, label]) => <div key={label}><b>{n}</b>{label}</div>)}</div>
);

export default function Home() {
  const [topics, setTopics] = useState<Topic[] | null>(null);
  const [error, setError] = useState("");
  const [topic, setTopic] = useState("");
  const [mcqs, setMcqs] = useState<Mcq[]>([]);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<Record<number, number>>({});

  async function get(url: string) {
    const res = await fetch(url);
    if (!res.ok) throw new Error();
    return res.json();
  }
  const failed = () => setError("প্রশ্ন আনা যায়নি। আবার চেষ্টা করুন।");
  useEffect(() => { get("/api/quiz").then(setTopics).catch(failed); }, []);

  async function open(name: string) {
    setTopic(name); setMcqs([]); setIndex(0); setError("");
    try { setMcqs(await get("/api/quiz?topic=" + encodeURIComponent(name))); } catch { failed(); }
  }

  if (!topic) {
    const total = topics?.reduce((sum, t) => sum + t._count, 0) ?? 0;
    return (
      <>
        <header className="hero">
          <div>
            <b className="small">EXAM PREPARATION</b>
            <h1>English Practice</h1>
            <p>চাকরির পরীক্ষার জন্য বিষয়ভিত্তিক English MCQ অনুশীলন করুন।</p>
            <a href="#topics">টপিক দেখুন →</a>
          </div>
          <img src="/practice.svg" alt="" width={194} height={149} />
        </header>
        <Stats items={[[topics?.length ?? 0, "মোট টপিক"], [total, "প্রকাশিত প্রশ্ন"], [Object.keys(picked).length, "এই সেশনে উত্তর"]]} />
        <p className="label" id="topics">TOPIC LIBRARY</p>
        <h2>টপিক বেছে নিন</h2>
        {error && <p className="notice wrong">{error}</p>}
        {!topics && !error && <p className="muted">আনা হচ্ছে…</p>}
        {topics?.length === 0 && <p className="notice card">এখনো কোনো প্রশ্ন প্রকাশিত হয়নি। পরে আবার চেষ্টা করুন।</p>}
        <div className="grid">
          {topics?.map((t) => (
            <button key={t.topic} className="topic" onClick={() => open(t.topic)}>
              <span className="tag">{t.topic[0]}</span>
              <span>{t.topic}<small>{bangla[t.topic]}</small></span>
              <em>{t._count} প্রশ্ন →</em>
            </button>
          ))}
        </div>
      </>
    );
  }

  const q = mcqs[index];
  const answer = q ? q.bookAnswer ?? q.aiAnswer : null;
  const chosen = q ? picked[q.id] : undefined;
  const answered = mcqs.filter((m) => picked[m.id] !== undefined);
  const correct = answered.filter((m) => picked[m.id] === (m.bookAnswer ?? m.aiAnswer)).length;

  return (
    <>
      <button onClick={() => setTopic("")}>← টপিক পরিবর্তন</button>
      <h1>{topic}</h1>
      <Stats items={[[correct, "সঠিক"], [answered.length, "উত্তর দিয়েছেন"], [mcqs.length, "মোট প্রশ্ন"]]} />
      {error && <p className="notice wrong">{error}</p>}
      {!q && !error && <p className="muted">আনা হচ্ছে…</p>}
      {q && (
        <section className="card">
          <span className="label">প্রশ্ন {index + 1} / {mcqs.length}</span>
          <div className="bar"><span style={{ width: `${(answered.length / mcqs.length) * 100}%` }} /></div>
          <h2>{q.question}</h2>
          {q.options.map((o, i) => {
            const done = chosen !== undefined;
            const state = !done ? "" : i === answer ? "right" : i === chosen ? "wrong" : "";
            return (
              <button key={i} className={"opt " + state} disabled={done} onClick={() => setPicked({ ...picked, [q.id]: i })}>
                <i>{letter(i)}</i>{o} {state === "right" ? "✓" : state === "wrong" ? "×" : ""}
              </button>
            );
          })}
          {chosen !== undefined && answer !== null && (
            <>
              <p role="status" className={"notice " + (chosen === answer ? "right" : "wrong")}>
                {chosen === answer ? "সঠিক উত্তর!" : "উত্তরটি ভুল।"} সঠিক উত্তর: {letter(answer)}. {q.options[answer]}
              </p>
              <p className="muted">নির্বাচিত উত্তর পরিবর্তন করা যাবে না।</p>
            </>
          )}
          <div className="actions">
            <button disabled={index === 0} onClick={() => setIndex(index - 1)}>আগের প্রশ্ন</button>
            <button className="primary" disabled={index >= mcqs.length - 1} onClick={() => setIndex(index + 1)}>পরের প্রশ্ন →</button>
          </div>
        </section>
      )}
    </>
  );
}
