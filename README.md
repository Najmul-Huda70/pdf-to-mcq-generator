# PDF থেকে MCQ

## 1. Account ও key
- PostgreSQL: Neon (বা Prisma Postgres) থেকে connection string
- Cloudinary: cloud name, API key, API secret
- Google AI Studio: Gemini API key

## 2. GitHub
    git init
    git add .
    git commit -m "first version"
    git branch -M main
    git remote add origin <আপনার repo URL>
    git push -u origin main

## 3. Vercel
Repo import করুন, `.env.example`-এর variable গুলো Environment Variables-এ দিন, তারপর Deploy।
Build-এর সময় database table নিজে তৈরি হয়।

## 4. Test
1. /admin খুলে password দিন, PDF বাছুন, MCQ আছে এমন 2-3টা page দিন।
2. Review থেকে publish করুন।
3. হোম পেজে topic বেছে quiz দিন।

Processing চলার সময় admin tab খোলা রাখুন। বন্ধ হলে একই PDF আবার দিন, হয়ে যাওয়া page বাদ যাবে।

## Local-এ চালানো (ঐচ্ছিক)
    cp .env.example .env    # মান বসান
    npm install
    npx prisma db push
    npm run dev
