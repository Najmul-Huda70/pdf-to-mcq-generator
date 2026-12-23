import { createHash } from "crypto";
import { prisma, isAdmin, fail } from "@/lib/db";
import { readPage } from "@/lib/ai";

export const maxDuration = 300;

async function uploadImage(file: File) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  const folder = "mcq-pages";
  const signature = createHash("sha1")
    .update(`folder=${folder}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`)
    .digest("hex");
  const body = new FormData();
  body.set("file", file);
  body.set("folder", folder);
  body.set("timestamp", timestamp);
  body.set("api_key", process.env.CLOUDINARY_API_KEY!);
  body.set("signature", signature);
  const res = await fetch(
    `https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`,
    { method: "POST", body },
  );
  const json = await res.json();
  if (!res.ok) throw new Error("Cloudinary: " + json.error?.message);
  return json.secure_url as string;
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const form = await req.formData();
  const file = form.get("image") as File;
  const book = String(form.get("book"));
  const number = Number(form.get("number"));

  try {
    if (await prisma.page.findUnique({ where: { book_number: { book, number } } }))
      return Response.json({ skipped: true });

    const topics = (await prisma.mcq.findMany({ distinct: ["topic"], select: { topic: true } }))
      .map((t) => t.topic);
    const data = Buffer.from(await file.arrayBuffer()).toString("base64");
    const found = await readPage(data, file.type, topics);
    const imageUrl = await uploadImage(file);

    const valid = (i: number | null, n: number) => (i !== null && i >= 0 && i < n ? i : null);
    const mcqs = found
      .filter((q) => q.question.trim() && q.options.length >= 2)
      .map((q) => {
        const bookAnswer = valid(q.bookAnswer, q.options.length);
        const aiAnswer = valid(q.aiAnswer, q.options.length);
        return {
          ...q, bookAnswer, aiAnswer,
          needsReview: bookAnswer === null || bookAnswer !== aiAnswer || q.options.length < 4,
        };
      });
    await prisma.page.create({ data: { book, number, imageUrl, mcqs: { create: mcqs } } });
    return Response.json({ saved: mcqs.length });
  } catch (e: any) {
    console.error(e);
    return fail(String(e.message).slice(0, 200), e.status || 500);
  }
}
