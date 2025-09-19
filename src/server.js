require("dotenv").config();
const express = require("express");
const cors = require("cors");
const fs = require("fs");
const path = require("path");
const { OpenAI } = require("openai");
const { initDb } = require("./db");
const { embed, fromBuffer } = require("./embeddings");

const PORT = Number(process.env.PORT);
const HOST = process.env.HOST;
const DATA_DIR = path.resolve(path.join(__dirname, "..", "data"));
const DB_PATH = path.resolve(
  path.join(__dirname, "..", "db", "Everything.sqlite")
);

const FAKE_TODAY = process.env.FAKE_TODAY || "";
const FAKE_TIME = process.env.FAKE_TIME || "";
const FAKE_LOCATION = process.env.FAKE_LOCATION || "";

const OPENAI_MODEL = process.env.OPENAI_MODEL;
const OPENAI_KEY = process.env.OPENAI_API_KEY;

const openai = new OpenAI({ apiKey: OPENAI_KEY });
const { loadAll } = initDb(DB_PATH);

const app = express();
app.use(cors());
app.use(express.json());

function loadCSV(fileName) {
  const file = path.join(DATA_DIR, fileName);
  if (!fs.existsSync(file)) return [];
  const [head, ...rows] = fs.readFileSync(file, "utf8").trim().split("\n");
  const keys = head.split(",").map((h) => h.trim());
  return rows.map((r) =>
    Object.fromEntries(keys.map((k, i) => [k, (r.split(",")[i] || "").trim()]))
  );
}

function dot(a, b) {
  let s = 0;
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i++) s += a[i] * b[i];
  return s;
}

function topK(queryVec, k) {
  const rows = loadAll.all?.() ?? [];
  const scored = rows.map((r) => {
    const v = fromBuffer(r.vec);
    return { id: r.id, path: r.path, text: r.text, score: dot(v, queryVec) };
  });
  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, k);
}

async function answer({ system, user, contexts = [] }) {
  const contextBlock = contexts.length
    ? "\n\nContext:\n" +
      contexts.map((c, i) => `[${i + 1}] ${c.text}`).join("\n\n")
    : "";

  const messages = [
    { role: "system", content: system },
    { role: "user", content: user + contextBlock },
  ];

  const resp = await openai.chat.completions.create({
    model: OPENAI_MODEL,
    messages,
    temperature: 0,
  });

  return resp.choices[0]?.message?.content;
}

/* ---------- Routes ---------- */

// GET /api/notifications

app.get("/api/notifications", async (_req, res) => {
  try {
    const nowText = `${FAKE_TODAY} ${FAKE_TIME}`;
    const location = FAKE_LOCATION;
    const calendar = loadCSV("calendar.csv");

    const system = `You are helpful. Today is ${FAKE_TODAY},  now its ${FAKE_TIME}.`;

    const user =
      `Context: today's events [{title,location,date,time,duration_hours}].

Keep only date={DATE_ISO}, HH:MM time, 
start=date+time; end=start+duration_hours.

If 0-60m to start -> "Title at HH:MM (Location)".
Else if start<=now<end -> "Title in progress - join now (Location)".
Else -> next later event "Title at HH:MM (Location)".

24h time, <15 words, output only sentence.

    `.trim();

    const message = await answer({
      system,
      user,
      contexts: [{ text: JSON.stringify(calendar) }],
    });

    res.json({
      now: nowText,
      location,
      cards: [{ type: "now", title: "Notification", message }],
    });
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
});

// POST /api/ask
// RAG-style Q&A:
app.post("/api/ask", async (req, res) => {
  try {
    const question = String(req.body?.question || "").trim();
    if (!question)
      return res.status(400).json({ error: "question is required" });

    const queryVec = await embed(question);
    const hits = topK(queryVec, 8);

    const system = `You are helpful. Today is ${FAKE_TODAY}, time is ${FAKE_TIME}. Keep responses short and very clear.`;

    const text = await answer({
      system,
      user: `Question: ${question}`,
      contexts: hits,
    });

    res.json({ answer: text });
  } catch (err) {
    res.status(500).json({ error: String(err?.message || err) });
  }
});

/* ---------- Start ---------- */
if (require.main === module) {
  app.listen(PORT, HOST, () => {
    console.log(`server running at http://${HOST}:${PORT}`);
  });
}

module.exports = { app, answer };
