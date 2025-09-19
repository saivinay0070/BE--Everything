# Everything Backend

This is a small Node.js backend.  
It does two simple things:

- **Answers questions**: looks up text from a local SQLite database and asks OpenAI for a reply.
- **Makes notifications**: creates one notification card using a fake clock and calendar data in `data/`.

## What you need

- Node.js 18 or newer
- An OpenAI API key with access to the chat model you want to use

## Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Duplicate `.env` (or edit it directly) and fill in the values you care about:
   - `PORT` / `HOST`: where the Express server listens (defaults to `localhost:3005`).
   - `OPENAI_API_KEY`: your key from the OpenAI dashboard.
   - `OPENAI_MODEL`: e.g. `gpt-4o-mini`.
   - `CHUNK_SIZE` and `CHUNK_OVERLAP`: how the indexer slices files before embedding.
   - `FAKE_TODAY`, `FAKE_TIME`, `FAKE_LOCATION`: optional overrides that let you freeze the clock and set a custom location for notifications.
3. Provided sample files in `data/`. Supported formats are plain JSON, and CSV.

## Index the data

Run the CLI once

```bash
npm run index
```

This reads every file under `data/`, chops them into overlapping chunks, creates embeddings with `@xenova/transformers`, and stores both text and vectors in `db/Everything.sqlite`.

## Run the API

Development mode (auto restarts on changes):

```bash
npm run dev
```

## API quick look

- `POST /api/ask`
  - Body: `{ "question": "What is on my calendar today?" }`
  - The server embeds the question, finds the top matching chunks in SQLite, and asks OpenAI for a short answer. Response: `{ "answer": "..." }`.
- `GET /api/notifications`
  - Returns `{ now, location, cards }` with one notification message generated from the current (or fake) time and the calendar rows.

## Data folders

- `data/`: source content that powers both endpoints.
- `db/Everything.sqlite`: generated database that keeps both document text and vector embeddings.
