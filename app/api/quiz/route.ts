import { prisma } from "@/lib/db";

export async function GET(req: Request) {
  const topic = new URL(req.url).searchParams.get("topic");
  if (!topic) {
    const rows = await prisma.mcq.groupBy({
      by: ["subject", "topic"], where: { published: true }, _count: true, orderBy: { topic: "asc" },
    });
    return Response.json(rows);
  }
  const mcqs = await prisma.mcq.findMany({
    where: { published: true, topic },
    orderBy: [{ pageId: "asc" }, { id: "asc" }],
    select: { id: true, question: true, options: true, bookAnswer: true, aiAnswer: true },
  });
  return Response.json(mcqs);
}
