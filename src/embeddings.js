const { pipeline } = require('@xenova/transformers');

const MODEL_ID = 'Xenova/all-MiniLM-L6-v2';

let embedderPromise = null;
async function getEmbedder() {
  if (!embedderPromise) {
    embedderPromise = pipeline('feature-extraction', MODEL_ID);
  }
  return embedderPromise;
}

async function embed(text) {
  const model = await getEmbedder();
  const out = await model(text, { pooling: 'mean', normalize: true });
  return out.data;
}

function toF32Buffer(f32) {
  return Buffer.from(new Float32Array(f32).buffer);
}

function fromBuffer(buf) {
  return new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
}

module.exports = {
  embed,
  fromBuffer,
  getEmbedder,
  toF32Buffer,
};
