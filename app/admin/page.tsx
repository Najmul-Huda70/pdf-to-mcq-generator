"use client";
import { useRef, useState } from "react";

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export default function Admin() {
  const [password, setPassword] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(3);
  const [log, setLog] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [list, setList] = useState<{ total: number; mcqs: any[] } | null>(null);
  const [flagged, setFlagged] = useState(true);
  const stop = useRef(false);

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

      for (let n = Math.max(from, 1); n <= Math.min(to, pdf.numPages) && !stop.current; n++) {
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
        body.set("book", `${file.name}-${file.size}`);
        body.set("number", String(n));

        for (let attempt = 1; ; attempt++) {
          add(`Page ${n}: পড়ছে...`);
          const r = await api("/api/process", { method: "POST", body });
          if (!r.error) { add(`Page ${n}: ${r.skipped ? "আগেই হয়েছে" : r.saved + "টা MCQ"}`); break; }
          add(`Page ${n}: ${r.status} ${r.error}`);
          if (![429, 500, 503, 504].includes(r.status) || attempt === 5) { stop.current = true; break; }
          await sleep(60000);
          if (stop.current) break;
        }
        await sleep(4000);
      }
      URL.revokeObjectURL(url);
    } catch (e: any) { add("Error: " + e.message); }
    setBusy(false);
  }

  async function load(f = flagged) {
    setFlagged(f);
    const r = await api("/api/admin?filter=" + (f ? "flagged" : "all"));
    if (r.error) return add(r.error);
    setList(r);
  }

  const edit = (i: number, patch: object) =>
    setList({ ...list!, mcqs: list!.mcqs.map((q, k) => (k === i ? { ...q, ...patch } : q)) });
  const drop = (id: number) =>
    setList((l) => l && { total: l.total - 1, mcqs: l.mcqs.filter((q) => q.id !== id) });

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

      <h2>Review</h2>
      <button onClick={() => load(true)}>সন্দেহজনক প্রশ্ন</button>
      <button onClick={() => load(false)}>সব draft</button>
      <button onClick={async () => {
        const r = await api("/api/admin", { method: "POST" });
        add(r.error ?? `${r.count}টা publish হয়েছে`);
        load();
      }}>মিল থাকা সব publish করুন</button>
      {list && <p>বাকি: {list.total}</p>}

      {list?.mcqs.map((q, i) => (
        <section className="q" key={q.id}>
          <p>Page {q.page.number}, প্রশ্ন {q.questionNo} <a href={q.page.imageUrl} target="_blank">page-এর ছবি দেখুন</a></p>
          <p className="warn">Tick: {q.bookAnswer === null ? "নেই" : String.fromCharCode(97 + q.bookAnswer)}, AI: {q.aiAnswer === null ? "নেই" : String.fromCharCode(97 + q.aiAnswer)}</p>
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
          <button onClick={async () => {
            const bookAnswer = q.bookAnswer ?? q.aiAnswer;
            if (bookAnswer === null) return add("সঠিক উত্তর বাছুন");
            const r = await api("/api/admin", { method: "PATCH", body: JSON.stringify({ ...q, bookAnswer }) });
            r.error ? add(r.error) : drop(q.id);
          }}>Publish</button>
          <button onClick={async () => {
            const r = await api("/api/admin?id=" + q.id, { method: "DELETE" });
            r.error ? add(r.error) : drop(q.id);
          }}>প্রশ্ন মুছুন</button>
          <button onClick={async () => {
            const r = await api("/api/admin?page=" + q.pageId, { method: "DELETE" });
            r.error ? add(r.error) : load();
          }}>পুরো page মুছুন (আবার পড়াতে)</button>
        </section>
      ))}
    </>
  );
}
