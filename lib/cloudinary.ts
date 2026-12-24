import { createHash } from "crypto";
import { bookPage } from "@/lib/page-name";

export async function uploadImage(file: File, book: string, number: number) {
  const timestamp = String(Math.floor(Date.now() / 1000));
  // e.g. master-english-1a2b3c_p0005_book-p0105
  const slug = book.replace(/\.pdf-\d+$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || "book";
  const id = `${slug}-${createHash("sha1").update(book).digest("hex").slice(0, 6)}`;
  const pad = (n: number) => String(n).padStart(4, "0");
  const folder = `mcq-pages/${id}`;
  const publicId = `${id}_p${pad(number)}_book-p${pad(bookPage(book, number))}`;
  const signature = createHash("sha1")
    .update(`folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${process.env.CLOUDINARY_API_SECRET}`)
    .digest("hex");
  const body = new FormData();
  body.set("file", file);
  body.set("folder", folder);
  body.set("public_id", publicId);
  body.set("timestamp", timestamp);
  body.set("api_key", process.env.CLOUDINARY_API_KEY!);
  body.set("signature", signature);
  const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body });
  const json = await res.json();
  if (!res.ok) throw new Error("Cloudinary: " + json.error?.message);
  return json.secure_url as string;
}
