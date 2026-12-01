// Vercel serverless function: POST /api/chat
// Proxies the portfolio assistant to Gemini 2.5 Flash so the API key stays on the server.
// The key is read from the GEMINI_API_KEY environment variable and is never sent to the browser.

const SYSTEM_INSTRUCTION = require('./_knowledge');

const GEMINI_URL = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent';
const MAX_TURNS = 20;          // conversation turns kept per request
const MAX_CHARS = 2000;        // per message
const TIMEOUT_MS = 25000;

function validContents(contents) {
  if (!Array.isArray(contents) || contents.length === 0 || contents.length > MAX_TURNS) return null;
  const clean = [];
  for (const turn of contents) {
    const text = turn && Array.isArray(turn.parts) && turn.parts[0] && turn.parts[0].text;
    if (!['user', 'model'].includes(turn && turn.role) || typeof text !== 'string') return null;
    if (!text.trim() || text.length > MAX_CHARS) return null;
    clean.push({ role: turn.role, parts: [{ text }] });
  }
  return clean[clean.length - 1].role === 'user' ? clean : null;
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Method not allowed' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(503).json({ error: 'The assistant is not configured yet' });

  let body = req.body;
  if (typeof body === 'string') {
    try { body = JSON.parse(body); } catch { body = null; }
  }
  const contents = validContents(body && body.contents);
  if (!contents) return res.status(400).json({ error: 'Invalid message' });

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const upstream = await fetch(GEMINI_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_INSTRUCTION }] },
        contents,
        generationConfig: { temperature: 0.7, maxOutputTokens: 800 },
      }),
      signal: controller.signal,
    });
    const data = await upstream.json().catch(() => ({}));

    if (!upstream.ok) {
      // log only the status, never the key or the visitor's messages
      console.error('Gemini error', upstream.status);
      const busy = upstream.status === 429;
      return res.status(busy ? 429 : 502).json({ error: busy ? 'The assistant is busy, please try again shortly' : 'The assistant is unavailable right now' });
    }

    const parts = data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
    const reply = Array.isArray(parts) ? parts.map(p => p.text || '').join('').trim() : '';
    if (!reply) return res.status(502).json({ error: 'The assistant returned no answer' });

    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json({ reply });
  } catch (err) {
    console.error('Gemini request failed', err.name);
    return res.status(504).json({ error: 'The assistant timed out' });
  } finally {
    clearTimeout(timer);
  }
};
