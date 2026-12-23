# PDF to MCQ Generator

Scanned MCQ বই থেকে AI দিয়ে প্রশ্ন বের করে, যাচাই করে, topic অনুযায়ী quiz হিসেবে দেখানোর web app।

**Team:** Najmul Huda, Konok Foysal Hoque

## Features

- PDF থেকে page ধরে ধরে MCQ extraction
- Upload-এর পর background processing (PC বন্ধ থাকলেও চলে)
- AI দিয়ে দ্বিতীয়বার review (উত্তর ও প্রশ্নের বানান)
- সন্দেহজনক প্রশ্ন কারণসহ draft-এ, বাকিগুলো auto publish
- Admin থেকে edit, publish, draft ও delete
- Topic অনুযায়ী quiz ও score

## কীভাবে কাজ করে

```
PDF → browser-এ page-এর ছবি → Cloudinary → queue
    → Gemini extract → Gemini review → PostgreSQL → Publish / Draft
```

cron-job.org প্রতি ৫ মিনিটে `/api/worker` চালায়।

## Tech stack

Next.js 16, TypeScript, Prisma 7, PostgreSQL, Gemini API, Cloudinary, Vercel

## Environment variables

| নাম | কাজ |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (`postgres://...`) |
| `DIRECT_URL` | ঐচ্ছিক, `db push`-এর জন্য সরাসরি connection |
| `GEMINI_API_KEY` | Google AI Studio থেকে |
| `GEMINI_MODEL` | ঐচ্ছিক, default `gemini-3.5-flash-lite` |
| `GEMINI_REVIEW_MODEL` | ঐচ্ছিক, review-এর আলাদা model |
| `CLOUDINARY_CLOUD_NAME` | Cloudinary dashboard থেকে |
| `CLOUDINARY_API_KEY` | Cloudinary dashboard থেকে |
| `CLOUDINARY_API_SECRET` | Cloudinary dashboard থেকে |
| `ADMIN_PASSWORD` | `/admin`-এর password |
| `CRON_SECRET` | worker-এর গোপন key (`openssl rand -hex 32`) |

## Local-এ চালানো

Node.js 22 লাগবে।

```bash
git clone https://github.com/Najmul-Huda70/pdf-to-mcq-generator.git
cd pdf-to-mcq-generator
cp .env.example .env      # মানগুলো বসান
npm install
npx prisma db push
npm run dev
```

খুলুন: http://localhost:3000

## Deploy

1. Vercel-এ GitHub repo import করুন।
2. উপরের environment variables দিন।
3. Deploy করুন। Build-এর সময় database table তৈরি হয়।
4. cron-job.org-এ job বানান:
   - URL: `https://আপনার-site.vercel.app/api/worker`
   - সময়: প্রতি ৫ মিনিট
   - Header: `Authorization: Bearer <CRON_SECRET>`

## ব্যবহার

1. `/admin`-এ password দিন।
2. PDF ও page range বেছে **শুরু করুন** চাপুন।
3. Upload শেষ হলে tab বন্ধ করা যাবে।
4. **Draft** থেকে প্রশ্ন দেখে ঠিক করে publish করুন।
5. Home page-এ topic বেছে quiz দিন।

বড় বই আগে ভাগ করে নিন:

```bash
sudo apt install qpdf
mkdir -p ~/book-parts
qpdf --split-pages=100 "book.pdf" ~/book-parts/part.pdf
```

## Routes

| Route | কাজ |
|---|---|
| `/` | Quiz |
| `/admin` | Upload ও review |
| `/api/upload` | Page-এর ছবি queue-তে রাখা |
| `/api/worker` | Queue process করা |
| `/api/admin` | প্রশ্ন দেখা ও পরিবর্তন |
| `/api/quiz` | Published প্রশ্ন |

## সীমাবদ্ধতা

- এখন subject শুধু English।
- Upload শেষ হওয়া পর্যন্ত tab খোলা রাখতে হয়।
- Free plan-এর limit শেষ হলে কাজ পরে চলে।
- AI ভুল করতে পারে, published প্রশ্নও মাঝে মাঝে যাচাই করা দরকার।

## সতর্কতা

- `.env`, key বা password GitHub-এ দেবেন না।
- PDF কখনো project ফোল্ডার বা `public/`-এ রাখবেন না।
- বইয়ের content public করার আগে লেখক বা প্রকাশকের অনুমতি নিন।
