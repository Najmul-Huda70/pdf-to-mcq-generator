"use client";
import { useEffect, useRef, useState } from "react";
import { bookPage } from "@/lib/page-name";

const letter = (i: number) => String.fromCharCode(65 + i);
const colour: Record<string, string> = { done: "ok", failed: "bad" };

export default function Admin() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [tab, setTab] = useState<"upload" | "bank">("upload");
  const [data, setData] = useState<any>(null);
  const [view, setView] = useState({ filter: "draft", skip: 0 });
  const [edit, setEdit] = useState<any>(null);
  const [confirming, setConfirming] = useState(false);
  const [message, setMessage] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [from, setFrom] = useState(1);
  const [to, setTo] = useState(5);
  const [log, setLog] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const stop = useRef(false);
  const viewRef = useRef(view);

  const add = (s: string) => setLog((l) => [s, ...l].slice(0, 8));
  async function api(url: string, init: RequestInit = {}) {
    try {
      const res = await fetch(url, { ...init, headers: { "x-admin-password": password } });
      const json = await res.json().catch(() => ({ error: "Server error" }));
      return { ...json, status: res.status };
    } catch {
      return { error: "Internet সংযোগ দেখুন", status: 0 };
    }
  }

  async function refresh(next = viewRef.current) {
    viewRef.current = next;
    setView(next);
    const r = await api(`/api/admin?filter=${next.filter}&skip=${next.skip}`);
    if (r.error) return setMessage(r.error);
    setData(r);
    setAuthed(true);
    setMessage("");
  }

  useEffect(() => {
    if (!authed) return;
    const t = setInterval(() => refresh(), 10000);
    return () => clearInterval(t);
  }, [authed]);

  async function run() {
    if (!file) return add("PDF বাছুন");
    setBusy(true); setProgress(0); stop.current = false;
    try {
      const pdfjs = await import("pdfjs-dist");
      pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
      const url = URL.createObjectURL(file);
      const pdf = await pdfjs.getDocument({ url, wasmUrl: "/pdfjs/" }).promise;
      add(`মোট page: ${pdf.numPages}`);
      const book = `${file.name}-${file.size}`;
      const have = (await api("/api/upload?book=" + encodeURIComponent(book))).numbers ?? [];

      for (let n = Math.max(from, 1); n <= Math.min(to, pdf.numPages) && !stop.current; n++) {
        const last = Math.min(to, pdf.numPages);
        setProgress(Math.round(((n - from + 1) / (last - from + 1)) * 100));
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
        body.set("title", title);
        const r = await api("/api/upload", { method: "POST", body });
        if (r.error) { add(`Page ${n}: ${r.error}`); break; }
        add(`Page ${n}: upload হয়েছে`);
      }
      add(stop.current ? "Upload থামানো হয়েছে" : "Upload শেষ। এখন tab বন্ধ করতে পারেন");
      refresh();
      URL.revokeObjectURL(url);
    } catch (e: any) { add("Error: " + e.message); }
    setBusy(false);
  }


  async function save(published: boolean) {
    const bookAnswer = edit.bookAnswer ?? edit.aiAnswer;
    const r = await api("/api/admin", { method: "PATCH", body: JSON.stringify({ ...edit, bookAnswer, published }) });
    if (r.error) return setMessage(r.error);
    setEdit(null);
    refresh();
  }

  async function remove() {
    const r = await api("/api/admin?id=" + edit.id, { method: "DELETE" });
    if (r.error) return setMessage(r.error);
    setEdit(null);
    setConfirming(false);
    refresh();
  }

  async function retry() {
    await api("/api/admin", { method: "POST" });
    await api("/api/worker");
    refresh();
  }

  if (!authed)
    return (
      <form className="card narrow" onSubmit={(e) => { e.preventDefault(); refresh(); }}>
        <h1>Admin Panel</h1>
        <p className="muted">অ্যাডমিন প্যানেলে প্রবেশ করতে পাসওয়ার্ড দিন।</p>
        <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required /></label>
        {message && <p className="warn">{message}</p>}
        <button className="primary">প্রবেশ করুন →</button>
      </form>
    );

  if (edit)
    return (
      <section className="card editor">
        <button className="ghost" onClick={() => { setEdit(null); setConfirming(false); setMessage(""); }}>← তালিকা</button>
        <h2>প্রশ্নের বিবরণ</h2>
        <p className="label">{edit.published ? "Published" : "Draft"} · {edit.page.title || edit.page.book} · পৃষ্ঠা {bookPage(edit.page.book, edit.page.number)} · প্রশ্ন {edit.questionNo}</p>
        <div className="notice soft">
          <b>Review note</b>
          <p>{edit.note || "কোনো সমস্যা ধরা পড়েনি।"}</p>
          <a href={edit.page.imageUrl} target="_blank" rel="noreferrer">মূল পৃষ্ঠার ছবি দেখুন ↗</a>
        </div>
        <label>টপিক<input list="topics" value={edit.topic} onChange={(e) => setEdit({ ...edit, topic: e.target.value })} /></label>
        <datalist id="topics">{data.topics.map((t: string) => <option key={t} value={t} />)}</datalist>
        <label>প্রশ্ন<textarea rows={3} value={edit.question} onChange={(e) => setEdit({ ...edit, question: e.target.value })} /></label>
        <div className="two">
          {edit.options.map((o: string, i: number) => (
            <label key={i}>অপশন {letter(i)}<input value={o} onChange={(e) => setEdit({ ...edit, options: edit.options.map((x: string, k: number) => (k === i ? e.target.value : x)) })} /></label>
          ))}
        </div>
        <label>সঠিক উত্তর
          <select value={edit.bookAnswer ?? edit.aiAnswer ?? ""} onChange={(e) => setEdit({ ...edit, bookAnswer: Number(e.target.value) })}>
            <option value="" disabled>বাছুন</option>
            {edit.options.map((o: string, i: number) => <option key={i} value={i}>{letter(i)}. {o}</option>)}
          </select>
        </label>
        {message && <p className="warn">{message}</p>}
        {confirming ? (
          <div className="notice wrong">
            <b>প্রশ্ন মুছে ফেলবেন?</b>
            <p>এই প্রশ্নটি স্থায়ীভাবে মুছে যাবে। এই কাজটি ফেরানো যাবে না।</p>
            <button onClick={() => setConfirming(false)}>বাতিল</button>
            <button className="danger" onClick={remove}>Delete question</button>
          </div>
        ) : (
          <div>
            <button className="primary" onClick={() => save(edit.published)}>Save</button>
            <button onClick={() => save(!edit.published)}>{edit.published ? "Move to draft" : "Publish"}</button>
            <button className="danger" onClick={() => setConfirming(true)}>Delete</button>
          </div>
        )}
      </section>
    );

  const total = view.filter === "draft" ? data.draft : data.published;
  return (
    <>
      <h1>প্রশ্ন ব্যবস্থাপনা</h1>
      <button className={tab === "upload" ? "on" : ""} onClick={() => setTab("upload")}>PDF Upload</button>
      <button className={tab === "bank" ? "on" : ""} onClick={() => setTab("bank")}>Question Bank</button>
      {message && <p className="warn">{message}</p>}

      <div className="two" hidden={tab !== "upload"}>
        <section className="card">
          <h2>PDF আপলোড</h2>
          <label>PDF file<input type="file" accept="application/pdf" disabled={busy} onChange={(e) => setFile(e.target.files?.[0] ?? null)} /></label>
          <label>বইয়ের নাম (ঐচ্ছিক)<input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Master English" /></label>
          <div className="two">
            <label>Start page<input type="number" min={1} value={from} onChange={(e) => setFrom(Math.max(+e.target.value, 1))} /></label>
            <label>End page<input type="number" min={1} value={to} onChange={(e) => setTo(+e.target.value)} /></label>
          </div>
          <button className="primary" disabled={busy || !file} onClick={run}>Start</button>
          <button disabled={!busy} onClick={() => (stop.current = true)}>Stop</button>
          <p className="notice soft">আপলোড চলাকালীন ট্যাব খোলা রাখুন। আপলোড শেষ হলে ট্যাব বন্ধ করলেও background processing চলবে।</p>
          {busy && <div className="bar"><span style={{ width: `${progress}%` }} /></div>}
          {log.map((line, i) => <p className="muted" key={i}>{line}</p>)}
        </section>
        <section className="card">
          <h2>Processing status</h2>
          <div className="stats four">
            {["pending", "processing", "done", "failed"].map((k) => <div key={k}><b>{data.counts[k] ?? 0}</b>{k}</div>)}
          </div>
          {data.errors.some((p: any) => p.error.includes("429")) && <p className="notice soft">AI limit পৌঁছেছে। প্রসেসিং স্বয়ংক্রিয়ভাবে আবার শুরু হবে।</p>}
          {data.pages.map((p: any) => (
            <p className="row" key={p.id}>
              <span>{p.title || p.book} · পৃষ্ঠা {bookPage(p.book, p.number)}</span>
              <b className={colour[p.status] ?? "label"}>{p.status}</b>
            </p>
          ))}
          {data.errors.length > 0 && <h3>Error list</h3>}
          {data.errors.map((p: any) => <p className="warn" key={p.id}>পৃষ্ঠা {bookPage(p.book, p.number)}: {p.error}</p>)}
          <button onClick={retry}>{data.counts.failed ? "Retry failed pages" : "এখনই চালান"}</button>
        </section>
      </div>

      {tab === "bank" && (
        <>
          <p className="muted">মোট {data.draft + data.published}টি প্রশ্ন · প্রতি পৃষ্ঠায় 20টি</p>
          <button className={view.filter === "draft" ? "on" : ""} onClick={() => refresh({ filter: "draft", skip: 0 })}>Draft ({data.draft})</button>
          <button className={view.filter === "published" ? "on" : ""} onClick={() => refresh({ filter: "published", skip: 0 })}>Published ({data.published})</button>
          <section className="card">
            {data.mcqs.length === 0 && <p className="muted">কোনো প্রশ্ন নেই।</p>}
            {data.mcqs.map((q: any) => (
              <button className="item" key={q.id} onClick={() => { setEdit(q); setMessage(""); }}>
                {q.question} →
                <small>{q.topic} · পৃষ্ঠা {bookPage(q.page.book, q.page.number)} · প্রশ্ন {q.questionNo}</small>
              </button>
            ))}
          </section>
          <p className="actions">
            <button disabled={view.skip === 0} onClick={() => refresh({ ...view, skip: Math.max(view.skip - 20, 0) })}>Previous</button>
            <button disabled={view.skip + 20 >= total} onClick={() => refresh({ ...view, skip: view.skip + 20 })}>Next →</button>
          </p>
        </>
      )}
    </>
  );
}
