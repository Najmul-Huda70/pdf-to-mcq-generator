import { prisma } from "@/lib/db";
import { readPage, reviewPage } from "@/lib/ai";

const minutes = (n: number) => new Date(Date.now() + n * 60000);

async function processPage(id: number, imageUrl: string) {
  const res = await fetch(imageUrl);
  if (!res.ok) throw new Error("Image download failed");
  const mime = res.headers.get("content-type") || "image/webp";
  const data = Buffer.from(await res.arrayBuffer()).toString("base64");
  const topics = (await prisma.mcq.findMany({ distinct: ["topic"], select: { topic: true } })).map((t) => t.topic);

  const found = (await readPage(data, mime, topics)).filter((q) => q.question.trim() && q.options.length >= 2);
  const checks = found.length ? await reviewPage(data, mime, found) : [];

  const mcqs = found.map((q, i) => {
    const valid = (n: number | null) => (n !== null && n >= 0 && n < q.options.length ? n : null);
    const check = checks.find((c) => c.index === i);
    const bookAnswer = valid(q.bookAnswer);
    const aiAnswer = valid(q.aiAnswer);
    const second = valid(check?.answer ?? null);
    const reasons: string[] = [];
    if (!check) reasons.push("review হয়নি");
    if (check?.problem) reasons.push(check.problem);
    if (q.options.length < 4) reasons.push("option ৪টার কম");
    if (aiAnswer === null || aiAnswer !== second) reasons.push("দুইবার AI-এর উত্তর মেলেনি");
    if (bookAnswer !== null && bookAnswer !== aiAnswer) reasons.push("বইয়ের tick-এর সাথে মেলেনি");
    const ok = reasons.length === 0;
    const question = check?.question?.trim() || q.question;
    if (question !== q.question) reasons.push("বানান ঠিক করা হয়েছে, আগে ছিল: " + q.question);
    return { ...q, question, bookAnswer, aiAnswer, published: ok, needsReview: !ok, note: reasons.join("; ") || null };
  });

  await prisma.page.update({
    where: { id },
    data: { status: "done", error: null, lockedAt: null, mcqs: { deleteMany: {}, create: mcqs } },
  });
}

export async function work() {
  const start = Date.now();
  await prisma.page.updateMany({
    where: { status: "processing", lockedAt: { lt: minutes(-6) } },
    data: { status: "pending" },
  });
  if (await prisma.page.count({ where: { status: "processing" } })) return;

  while (Date.now() - start < 150000) {
    const page = await prisma.page.findFirst({
      where: { status: "pending", nextTryAt: { lte: new Date() } },
      orderBy: { id: "asc" },
    });
    if (!page) return;
    const claimed = await prisma.page.updateMany({
      where: { id: page.id, status: "pending" },
      data: { status: "processing", lockedAt: new Date() },
    });
    if (!claimed.count) return;

    try {
      await processPage(page.id, page.imageUrl);
    } catch (e: any) {
      console.error(e);
      const busy = [429, 500, 503].includes(e.status);
      const attempts = busy ? page.attempts : page.attempts + 1;
      await prisma.page.update({
        where: { id: page.id },
        data: {
          status: attempts >= 3 ? "failed" : "pending",
          attempts,
          lockedAt: null,
          error: String(e.message).slice(0, 200),
          nextTryAt: minutes(e.status === 429 ? 30 : 3),
        },
      });
      if (busy) return;
    }
    await new Promise((r) => setTimeout(r, 5000));
  }
}
