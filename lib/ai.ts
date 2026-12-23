import { GoogleGenAI } from "@google/genai";

const nullableInt = { type: ["integer", "null"] };
const schema = {
  type: "object",
  properties: {
    mcqs: {
      type: "array",
      items: {
        type: "object",
        properties: {
          questionNo: { type: "string" }, topic: { type: "string" }, question: { type: "string" },
          options: { type: "array", items: { type: "string" } },
          bookAnswer: nullableInt, aiAnswer: nullableInt,
        },
        required: ["questionNo", "topic", "question", "options", "bookAnswer", "aiAnswer"],
      },
    },
  },
  required: ["mcqs"],
};

export async function readPage(data: string, mimeType: string, topics: string[]) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const res = await ai.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: [
      { inlineData: { mimeType, data } },
      { text: `This is one scanned page of an English MCQ book. Extract every MCQ.
- topic: a short topic name (Vocabulary, Grammar, Spelling, ...). Reuse one of these if it fits: ${topics.join(", ") || "none yet"}.
- question: without the options. For passage blanks, give the sentence containing the blank.
- Never invent text or write placeholders. Skip what you cannot read. No MCQ means an empty list.
- Never correct spelling inside options: wrong spellings can be intentional.
- bookAnswer: index from 0 of the option with a printed or handwritten tick, null if none. Do not guess.
- aiAnswer: your own answer (index from 0), decided without looking at the tick.` },
    ],
    config: { responseMimeType: "application/json", responseJsonSchema: schema },
  });
  return JSON.parse(res.text!).mcqs as {
    questionNo: string; topic: string; question: string; options: string[];
    bookAnswer: number | null; aiAnswer: number | null;
  }[];
}

export async function reviewPage(data: string, mimeType: string, mcqs: { question: string; options: string[] }[]) {
  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const list = mcqs.map((q, index) => ({ index, question: q.question, options: q.options }));
  const res = await ai.models.generateContent({
    model: process.env.GEMINI_REVIEW_MODEL || process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: [
      { inlineData: { mimeType, data } },
      { text: `You are a strict proofreader. Check these MCQs against the page image. Ignore any tick marks.
For each item return: index, answer (index from 0 of the correct option, null if unsure),
question (same text with only clear spelling mistakes fixed; do not reword, keep blanks and intentional errors),
problem (empty if fine; otherwise why a human must check: unreadable, missing text, more than one correct answer,
missing passage context, or a possible misspelling in an option of a question that is not about spelling).
Items: ${JSON.stringify(list)}` },
    ],
    config: {
      responseMimeType: "application/json",
      responseJsonSchema: {
        type: "object", required: ["items"],
        properties: { items: { type: "array", items: {
          type: "object", required: ["index", "answer", "question", "problem"],
          properties: { index: { type: "integer" }, answer: nullableInt, question: { type: "string" }, problem: { type: "string" } },
        } } },
      },
    },
  });
  return JSON.parse(res.text!).items as { index: number; answer: number | null; question: string; problem: string }[];
}
