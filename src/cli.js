#!/usr/bin/env node

const fs = require("fs");
const path = require("path");
require("dotenv").config();

const { initDb } = require("./db");
const { embed, toF32Buffer } = require("./embeddings");

const chunkSize = +process.env.CHUNK_SIZE;
const step = chunkSize - +process.env.CHUNK_OVERLAP;
console.log("process.argv:- ", process.argv);

const dataDir = "data";
const dbPath = "db/Everything.sqlite";
const { upsertDoc, upsertVec } = initDb(dbPath);

async function index(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      await index(file);
      continue;
    }

    const ext = path.extname(file).toLowerCase();
    if (![".txt", ".md", ".json", ".csv"].includes(ext)) continue;

    const text = fs.readFileSync(file, "utf8");
    for (let start = 0, i = 0; start < text.length; start += step, i += 1) {
      const chunk = text.slice(start, start + chunkSize);
      const id = `${path.relative(dataDir, file)}::${i}`;
      const vec = await embed(chunk);

      upsertDoc.run({
        id,
        path: file,
        text: chunk,
        meta: JSON.stringify({ chunk: i }),
      });

      upsertVec.run({ id, dim: vec.length, vec: toF32Buffer(vec) });
    }
  }
}

index(dataDir).catch((err) => {
  console.error("Error:", err);
  process.exit(1);
});
