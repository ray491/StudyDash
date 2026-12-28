import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, loadEnv, type Plugin } from 'vite';

function readBody(req: IncomingMessage, limitBytes: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > limitBytes) {
        reject(new Error('Request body is too large.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

function sendJson(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(payload));
}

const QUESTION_SCHEMA = {
  type: 'OBJECT',
  properties: {
    questions: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          question: { type: 'STRING' },
          options: { type: 'ARRAY', items: { type: 'STRING' } },
          correctIndex: { type: 'INTEGER' },
          explanation: { type: 'STRING' },
        },
        required: ['question', 'options', 'correctIndex', 'explanation'],
      },
    },
  },
  required: ['questions'],
};

const PROMPT = [
  'You write multiple-choice quiz questions for a study runner game.',
  'Use only the document text supplied after this message. Do not use outside knowledge.',
  'Write 12 questions that cover different parts of the document.',
  'Rules:',
  '- Each question has exactly 4 answer options and exactly one correct answer.',
  '- The 3 wrong options must be believable and similar in length to the correct answer.',
  '- Never use "all of the above" or "none of the above".',
  '- Mix easy, medium, and hard questions. Test understanding, not page numbers.',
  '- Give a short explanation (one sentence) for the correct answer.',
  '- Respond with JSON only, using the given schema. correctIndex is 0, 1, 2, or 3.',
].join('\n');

interface GeminiResult {
  ok: boolean;
  status: number;
  questions?: unknown;
  error?: string;
}

async function callGemini(model: string, apiKey: string, text: string): Promise<GeminiResult> {
  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: PROMPT }, { text: `DOCUMENT TEXT:\n${text}` }] }],
          generationConfig: {
            temperature: 0.4,
            responseMimeType: 'application/json',
            responseSchema: QUESTION_SCHEMA,
          },
        }),
        signal: AbortSignal.timeout(20_000),
      },
    );
    if (!response.ok) {
      const detail = await response.text().catch(() => '');
      return { ok: false, status: response.status, error: detail.slice(0, 240) };
    }
    const data = (await response.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    const rawText = (data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? '')
      .join('')
      .trim();
    const jsonText = rawText.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(jsonText);
    } catch {
      return { ok: false, status: 502, error: 'bad-json' };
    }
    const questions = (parsedJson as { questions?: unknown })?.questions;
    if (!Array.isArray(questions)) return { ok: false, status: 502, error: 'bad-shape' };
    return { ok: true, status: 200, questions };
  } catch (error) {
    return {
      ok: false,
      status: 0,
      error: error instanceof Error ? error.message.slice(0, 200) : 'request-failed',
    };
  }
}

function questionsApi(env: Record<string, string>): Plugin {
  const middleware = (req: IncomingMessage, res: ServerResponse, next: () => void): void => {
    if (!req.url || !req.url.startsWith('/api/questions')) {
      next();
      return;
    }
    if (req.method !== 'POST') {
      sendJson(res, 405, { error: 'method-not-allowed' });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY || env.GEMINI_API_KEY;
    if (!apiKey) {
      sendJson(res, 503, { error: 'no-key' });
      return;
    }

    void (async () => {
      let text = '';
      try {
        const raw = await readBody(req, 2_000_000);
        const parsed = JSON.parse(raw) as { text?: unknown };
        if (typeof parsed.text !== 'string' || parsed.text.trim().length < 40) {
          sendJson(res, 400, { error: 'text-required' });
          return;
        }
        text = parsed.text.trim().slice(0, 60_000);
      } catch {
        sendJson(res, 400, { error: 'bad-request' });
        return;
      }

      const preferred = process.env.GEMINI_MODEL || env.GEMINI_MODEL || 'gemini-flash-lite-latest';
      const models = [...new Set([preferred, 'gemini-2.5-flash', 'gemini-3.1-flash-lite'])];
      for (const model of models) {
        const result = await callGemini(model, apiKey, text);
        if (result.ok) {
          console.log(`[questions-api] questions generated with ${model}`);
          sendJson(res, 200, { questions: result.questions });
          return;
        }
        console.error(`[questions-api] ${model} failed (${result.status}): ${result.error ?? 'unknown error'}`);
      }
      sendJson(res, 502, { error: 'ai-failed' });
    })();
  };

  return {
    name: 'study-dash-questions-api',
    configureServer(server) {
      server.middlewares.use(middleware);
    },
    configurePreviewServer(server) {
      server.middlewares.use(middleware);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  return {
    plugins: [questionsApi(env)],
    server: { host: '127.0.0.1' },
    preview: { host: '127.0.0.1' },
  };
});
