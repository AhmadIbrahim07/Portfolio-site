# Ahmad Ibrahim — AI/ML Engineer Portfolio

Personal portfolio site with project showcase, resume download and an AI assistant powered by Google Gemini 2.5 Flash.

## Structure

| Path | What it is |
|---|---|
| `index.html` | The whole site: markup, styles (Tailwind via CDN) and page scripts |
| `api/chat.js` | Vercel serverless function behind the chat widget; calls Gemini with the server-side key |
| `api/_knowledge.js` | The assistant's system prompt (site content and projects) |
| `Ahmad_Ibrahim_Resume.pdf` | Resume served for download |
| `vercel.json` | Vercel settings |

## Run locally

```bash
npm i -g vercel
cp .env.example .env        # then put your key in .env
vercel dev
```

Open http://localhost:3000. Without `vercel dev` (for example a plain static server) the page works but the chat cannot reach `/api/chat`.

## Deploy

The repo is connected to Vercel, so every push to `main` deploys to production.
Set the key once in the Vercel project (never in code):

```bash
vercel env add GEMINI_API_KEY production
```

## Updating the assistant

Edit `api/_knowledge.js` when projects or experience change, so the assistant's answers match the page.
