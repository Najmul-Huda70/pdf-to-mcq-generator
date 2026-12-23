"use client";
import { useEffect, useRef, useState } from "react";

export default function Admin() {
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(3);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<{ total: number; mcqs: any[] } | null>(null);
  const [view, setView] = useState({ filter: "draft", skip: 0 });
  const [info, setInfo] = useState<any>(null);
  const stop = useRef(false);

  useEffect(() => {
    if (!password) return;
    const t = setInterval(async () => {
      const r = await api("/api/admin");
      if (!r.error) setInfo(r);
    }, 10000);
    return () => clearInterval(t);
  }, [password]);

  const add = (s: string) => setLog((l) => [s, ...l].slice(0, 50));
  async function api(url: string, init: RequestInit = {}) {
    const res = await fetch(url, { ...init, headers: { "x-admin-password": password } });
    const data = await res.json().catch(() => ({ error: "Server error" }));
    return { ...data, status: res.status };
  }

  async function run() {
    if (!file || !password) return add("Password আর PDF দিন");
    setBusy(true); stop.current = false;
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const url = URL.createObjectURL(file);
      const pdf = await pdfjs.getDocument({ url, wasmUrl: "/pdfjs/" }).promise;
      add(`মোট page: ${pdf.numPages}`);
      const book = `${file.name}-${file.size}`;
      const have = (await api("/api/upload?book=" + encodeURIComponent(book))).numbers ?? [];

      for (let n = Math.max(from, 1); n <= Math.min(to, pdf.numPages) && !stop.current; n++) {
        if (have.includes(n)) continue;
        const page = await pdf.getPage(n);
        const scale = 1600 / page.getViewport({ scale: 1 }).width;
        const viewport = page.getViewport({ scale });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width; canvas.height = viewport.height;
        await page.render({ canvas, viewport }).promise;
        const toBlob = (type: string) => new Promise<Blob>((r) => canvas.toBlob((b) => r(b!), type, 0.85));
        let blob = await toBlob("image/webp");
        if (blob.type !== "image/webp") blob = await toBlob("image/jpeg");

        const body = new FormData();
        body.set("image", blob, `page-${n}`);
        body.set("book", book);
        body.set("number", String(n));
        const r = await api("/api/upload", { method: "POST", body });
        if (r.error) { add(`Page ${n}: ${r.error}`); break; }
        add(`Page ${n}: upload হয়েছে`);
      }
      add("Upload শেষ হলে tab বন্ধ করতে পারেন");
      URL.revokeObjectURL(url);
    } catch (e: any) { add("Error: " + e.message); }
    setBusy(false);
  }

  async function load(filter = view.filter, skip = view.skip) {
    const r = await api(`/api/admin?filter=${filter}&skip=${skip}`);
    if (r.error) return add(r.error);
    setView({ filter, skip }); setList(r); setInfo(r);
  }

  async function save(q: any, published: boolean) {
    const bookAnswer = q.bookAnswer ?? q.aiAnswer;
    if (published && bookAnswer === null) return add("সঠিক উত্তর বাছুন");
    const r = await api("/api/admin", { method: "PATCH", body: JSON.stringify({ ...q, bookAnswer, published }) });
    if (r.error) return add(r.error);
    add("Save হয়েছে");
    load();
  }

  const edit = (i: number, patch: object) =>
    setList({ ...list!, mcqs: list!.mcqs.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  return (
    <>
      <h1>PDF থেকে MCQ</h1>
      <input type="password" placeholder="Admin password" value={password} onChange={(e) => setPassword(e.target.value)} />
      <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] ?? null)} />
      <label>শুরুর page<input type="number" min={1} value={from} onChange={(e) => setFrom(+e.target.value)} /></label>
      <label>শেষ page<input type="number" min={1} value={to} onChange={(e) => setTo(+e.target.value)} /></label>
      <button disabled={busy} onClick={run}>শুরু করুন</button>
      <button disabled={!busy} onClick={() => (stop.current = true)}>Stop</button>
      <pre style={{ whiteSpace: "pre-wrap" }}>{log.join("\n")}</pre>

      {info && <p>Page: {info.pages.map((p: any) => `${p.status} ${p._count}`).join(", ")}</p>}
      {info?.errors.map((e: any) => <p className="warn" key={e.number}>Page {e.number}: {e.error}</p>)}
      <button onClick={async () => { await api("/api/admin", { method: "POST" }); await api("/api/worker"); add("আবার চালু করা হলো"); }}>এখনই চালান / failed আবার পড়ুন</button>

      <h2>MCQ</h2>
      <button onClick={() => load("draft", 0)}>Draft (নিজে দেখুন)</button>
      <button onClick={() => load("published", 0)}>Published</button>
      {list && <p>{view.filter}: {list.total}</p>}
      {view.skip > 0 && <button onClick={() => load(view.filter, view.skip - 20)}>আগের ২০টা</button>}
      {list && view.skip + 20 < list.total && <button onClick={() => load(view.filter, view.skip + 20)}>পরের ২০টা</button>}

      {list?.mcqs.map((q, i) => (
        <section className="q" key={q.id}>
          <p>Page {q.page.number}, প্রশ্ন {q.questionNo} <a href={q.page.imageUrl} target="_blank">page-এর ছবি দেখুন</a></p>
          {q.note && <p className="warn">{q.note}</p>}
          <input aria-label="Topic" value={q.topic} onChange={(e) => edit(i, { topic: e.target.value })} />
          <textarea aria-label="Question" value={q.question} onChange={(e) => edit(i, { question: e.target.value })} />
          {q.options.map((o: string, k: number) => (
            <input key={k} aria-label={`Option ${k + 1}`} value={o}
              onChange={(e) => edit(i, { options: q.options.map((x: string, j: number) => (j === k ? e.target.value : x)) })} />
          ))}
          <select aria-label="সঠিক উত্তর" value={q.bookAnswer ?? q.aiAnswer ?? ""}
            onChange={(e) => edit(i, { bookAnswer: Number(e.target.value) })}>
            <option value="" disabled>সঠিক উত্তর বাছুন</option>
            {q.options.map((o: string, k: number) => <option key={k} value={k}>{String.fromCharCode(97 + k)}. {o}</option>)}
          </select>
          <button onClick={() => save(q, q.published)}>Save</button>
          <button onClick={() => save(q, !q.published)}>{q.published ? "Draft-এ নিন" : "Publish"}</button>
          <button onClick={async () => {
            const r = await api("/api/admin?id=" + q.id, { method: "DELETE" });
            r.error ? add(r.error) : load();
          }}>মুছুন</button>
        </section>
      ))}
    </>
  );
}
