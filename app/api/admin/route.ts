import { prisma, isAdmin, fail } from "@/lib/db";

export async function GET(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const q = new URL(req.url).searchParams;
  const where = { published: q.get("filter") === "published" };
  const fields = { id: true, number: true, book: true, title: true, status: true, error: true };
  const [draft, published, mcqs, counts, active, recent, errors, topics] = await Promise.all([
    prisma.mcq.count({ where: { published: false } }),
    prisma.mcq.count({ where: { published: true } }),
    prisma.mcq.findMany({
      where, include: { page: true }, orderBy: [{ pageId: "asc" }, { id: "asc" }],
      skip: Math.max(Number(q.get("skip")) || 0, 0), take: 20,
    }),
    prisma.page.groupBy({ by: ["status"], _count: true }),
    prisma.page.findMany({ where: { status: { not: "done" } }, select: fields, orderBy: { id: "asc" }, take: 30 }),
    prisma.page.findMany({ where: { status: "done" }, select: fields, orderBy: { id: "desc" }, take: 10 }),
    prisma.page.findMany({ where: { error: { not: null } }, select: fields, take: 10 }),
    prisma.mcq.findMany({ distinct: ["topic"], select: { topic: true }, orderBy: { topic: "asc" } }),
  ]);
  return Response.json({
    draft, published, mcqs, errors,
    pages: [...active, ...recent],
    counts: Object.fromEntries(counts.map((c) => [c.status, c._count])),
    topics: topics.map((t) => t.topic),
  });
}

export async function PATCH(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const { id, question, topic, options, bookAnswer, published } = await req.json();
  if (!question?.trim() || !topic?.trim()) return fail("প্রশ্ন আর টপিক দিন", 400);
  if (published && (bookAnswer === null || !options[bookAnswer])) return fail("সঠিক উত্তর বাছুন", 400);
  await prisma.mcq.update({
    where: { id },
    data: { question, topic: topic.trim(), options, bookAnswer, published, needsReview: !published },
  });
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const { count } = await prisma.page.updateMany({
    where: { status: "failed" },
    data: { status: "pending", attempts: 0, error: null, nextTryAt: new Date() },
  });
  return Response.json({ count });
}

export async function DELETE(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  await prisma.mcq.delete({ where: { id: Number(new URL(req.url).searchParams.get("id")) } });
  return Response.json({ ok: true });
}
