import { after } from "next/server";
import { prisma, isAdmin, fail } from "@/lib/db";
import { uploadImage } from "@/lib/cloudinary";
import { work } from "@/lib/worker";

export const maxDuration = 300;

export async function GET(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const book = new URL(req.url).searchParams.get("book") || "";
  const pages = await prisma.page.findMany({ where: { book }, select: { number: true } });
  return Response.json({ numbers: pages.map((p) => p.number) });
}

export async function POST(req: Request) {
  if (!isAdmin(req)) return fail("Password ভুল", 401);
  const form = await req.formData();
  const book = String(form.get("book"));
  const number = Number(form.get("number"));
  try {
    if (!(await prisma.page.findUnique({ where: { book_number: { book, number } } }))) {
      const title = String(form.get("title") || "").trim().slice(0, 80) || book.replace(/\.pdf-\d+$/i, "");
      const imageUrl = await uploadImage(form.get("image") as File, book, number);
      await prisma.page.create({ data: { book, number, title, imageUrl, status: "pending" } });
    }
    after(work);
    return Response.json({ ok: true });
  } catch (e: any) {
    console.error(e);
    return fail(String(e.message).slice(0, 200), 500);
  }
}
