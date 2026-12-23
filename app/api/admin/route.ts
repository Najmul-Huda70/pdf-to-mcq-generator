import { prisma, isAdmin, fail } from "@/lib/db";

export async function GET(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const q = new URL(req.url).searchParams;
  const where = { published: q.get("filter") === "published" };
  const [total, mcqs, pages, errors] = await Promise.all([
    prisma.mcq.count({ where }),
    prisma.mcq.findMany({
      where, include: { page: true }, orderBy: [{ pageId: "asc" }, { id: "asc" }],
      skip: Number(q.get("skip")) || 0, take: 20,
    }),
    prisma.page.groupBy({ by: ["status"], _count: true }),
    prisma.page.findMany({ where: { error: { not: null } }, select: { number: true, error: true }, take: 3 }),
  ]);
  return Response.json({ total, mcqs, pages, errors });
}

export async function PATCH(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const { id, question, topic, options, bookAnswer, published } = await req.json();
  await prisma.mcq.update({
    where: { id },
    data: { question, topic, options, bookAnswer, published, needsReview: !published },
  });
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const { count } = await prisma.page.updateMany({
    where: { status: "failed" },
    data: { status: "pending", attempts: 0, nextTryAt: new Date() },
  });
  return Response.json({ count });
}

export async function DELETE(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  await prisma.mcq.delete({ where: { id: Number(new URL(req.url).searchParams.get("id")) } });
  return Response.json({ ok: true });
}
