import { prisma, isAdmin, fail } from "@/lib/db";

export async function GET(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const flagged = new URL(req.url).searchParams.get("filter") === "flagged";
  const where = { published: false, ...(flagged && { needsReview: true }) };
  const [total, mcqs] = await Promise.all([
    prisma.mcq.count({ where }),
    prisma.mcq.findMany({ where, include: { page: true }, orderBy: [{ pageId: "asc" }, { id: "asc" }], take: 20 }),
  ]);
  return Response.json({ total, mcqs });
}

export async function PATCH(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const { id, question, topic, options, bookAnswer } = await req.json();
  await prisma.mcq.update({
    where: { id },
    data: { question, topic, options, bookAnswer, published: true },
  });
  return Response.json({ ok: true });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const { count } = await prisma.mcq.updateMany({
    where: { published: false, needsReview: false },
    data: { published: true },
  });
  return Response.json({ count });
}

export async function DELETE(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const q = new URL(req.url).searchParams;
  if (q.has("page")) await prisma.page.delete({ where: { id: Number(q.get("page")) } });
  else await prisma.mcq.delete({ where: { id: Number(q.get("id")) } });
  return Response.json({ ok: true });
}
