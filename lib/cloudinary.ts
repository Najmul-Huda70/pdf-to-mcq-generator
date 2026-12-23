import { createHash } from "crypto";

export async function uploadImage(file: File) {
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
  const res = await fetch(`https://api.cloudinary.com/v1_1/${process.env.CLOUDINARY_CLOUD_NAME}/image/upload`, { method: "POST", body });
  const json = await res.json();
  if (!res.ok) throw new Error("Cloudinary: " + json.error?.message);
  return json.secure_url as string;
}
