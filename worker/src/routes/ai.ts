import { Hono } from 'hono';
import type { Env } from '../index';
import { requireAuth } from '../middleware/auth';

const ai = new Hono<{ Bindings: Env }>();

// Note: AI generation routes do NOT require auth — guests can also generate passages and questions.

// ─── Cloudflare AI helper ─────────────────────────────────────────────────────

// Free Workers AI model — included in 10,000 neurons/day free tier
const FREE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

async function callAI(
  env: Env,
  systemPrompt: string,
  userPrompt: string,
  maxTokens = 1024,
): Promise<string> {
  // Llama models via Workers AI Binding support the "system" role in messages[]
  // This is FREE — part of the 10,000 neurons/day Workers AI free tier
  const response = await env.AI.run(FREE_MODEL as never, {
    max_tokens: maxTokens,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: userPrompt },
    ],
  } as never) as Record<string, unknown>;

  // Workers AI Llama returns: { response: "..." } or { response: { ... } }
  const text = response?.response;
  if (typeof text === 'string') {
    return text;
  }
  if (typeof text === 'object' && text !== null) {
    return JSON.stringify(text);
  }

  // Fallback for unexpected shapes
  const raw = JSON.stringify(response) ?? '';
  console.error('[AI] Unexpected response shape:', raw.slice(0, 300));
  return raw;
}

function parseJson<T>(text: string): T | null {
  // Strip markdown code fences that Llama sometimes wraps JSON in
  // e.g. ```json\n{...}\n``` or ```\n{...}\n```
  const stripped = text
    .replace(/```(?:json)?\s*/gi, '')
    .replace(/```\s*/g, '')
    .trim();

  // Find the outermost JSON object
  const match = stripped.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try { return JSON.parse(match[0]) as T; } catch { return null; }
}

// ─── POST /ai/passage ─────────────────────────────────────────────────────────

ai.post('/passage', async (c) => {
  const body = await c.req.json<{
    words: Array<{ word: string; pos: string; definition: string }>;
  }>();

  if (!body.words?.length) {
    return c.json({ ok: false, error: '缺少词汇列表' }, 400);
  }

  const wordsList = body.words
    .map((w) => `- ${w.word} (${w.pos}) - ${w.definition}`)
    .join('\n');

  const system = 'You are an English learning content writer. Your task is to write short reading passages for language learners. Always respond with valid JSON only, no markdown, no explanation.';
  const user = `Write a short English passage for language learners using ALL of the following words.\n\nWords to include:\n${wordsList}\n\nRequirements:\n1. Every word in the list must appear at least once\n2. Each word must be used with the correct part of speech\n3. The passage must have logical coherence — not forced\n4. Difficulty level: A2-B1 (simple, clear sentences)\n5. Length: 80-120 words\n6. Natural, engaging tone\n\nRespond with this JSON format:\n{\n  "passage": "the full passage text",\n  "highlights": ["exact word forms used in the passage, in order of appearance"]\n}`;

  let result = null;
  try {
    for (let attempt = 0; attempt < 2; attempt++) {
      const raw = await callAI(c.env, system, user, 1024);
      console.log('[/ai/passage] raw response:', raw.slice(0, 200));
      result = parseJson<{ passage: string; highlights: string[] }>(raw);

      // Accept if we have a structurally valid passage (relax strict word-presence check
      // since Llama may use inflected forms or slightly different word forms)
      if (result?.passage && result?.highlights && result.passage.split(/\s+/).length >= 40) {
        break;
      }
      result = null;
    }
  } catch (err) {
    console.error('[/ai/passage] callAI error:', err);
    return c.json({ ok: false, error: `AI error: ${String(err)}` }, 500);
  }

  if (!result) {
    return c.json({ ok: false, error: '生成失败，请稍后重试' }, 500);
  }

  return c.json({ ok: true, data: result });
});

// ─── POST /ai/question ───────────────────────────────────────────────────────

ai.post('/question', async (c) => {
  const body = await c.req.json<{
    word: string; pos: string; definition: string; example: string;
  }>();

  const wordId = c.req.header('X-Word-Id');

  // Check cache first
  if (wordId) {
    const cached = await c.env.DB.prepare(
      'SELECT sentence, answer, options, hint FROM ai_question_cache WHERE word_id = ? ORDER BY RANDOM() LIMIT 1',
    ).bind(wordId).first<{ sentence: string; answer: string; options: string; hint: string }>();

    if (cached) {
      return c.json({
        ok: true,
        data: {
          sentence: cached.sentence,
          answer: cached.answer,
          options: JSON.parse(cached.options),
          hint: cached.hint,
          word_id: wordId,
        },
      });
    }
  }

  const system = 'You are an English vocabulary test writer. Create fill-in-the-blank questions for language learners. Always respond with valid JSON only, no markdown, no explanation.';
  const user = `Create one fill-in-the-blank question for the following English word.\n\nWord: ${body.word}\nPart of speech: ${body.pos}\nChinese meaning: ${body.definition}\nExample sentence: ${body.example}\n\nRequirements:\n1. Write a NEW sentence (do not copy the example sentence)\n2. The blank (___) should be filled with the target word or a common inflected form\n3. The sentence should make the correct answer clear from context\n4. Difficulty: B1 level\n5. Provide 4 options: the correct answer + 3 plausible distractors (same part of speech, similar frequency)\n6. Provide a short Chinese hint (4-8 characters) that describes the context\n\nRespond with this JSON format:\n{\n  "sentence": "sentence with ___ as the blank",\n  "answer": "correct answer",\n  "options": ["option1", "option2", "option3", "option4"],\n  "hint": "Chinese hint"\n}\nThe options array must be shuffled (correct answer not always first).`;

  const raw = await callAI(c.env, system, user, 512);
  const result = parseJson<{
    sentence: string; answer: string; options: string[]; hint: string;
  }>(raw);

  if (!result?.sentence || !result?.answer || !result?.options) {
    return c.json({ ok: false, error: '题目生成失败' }, 500);
  }

  // Cache it
  if (wordId) {
    await c.env.DB.prepare(
      'INSERT INTO ai_question_cache (id, word_id, sentence, answer, options, hint, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).bind(
      crypto.randomUUID(), wordId, result.sentence, result.answer,
      JSON.stringify(result.options), result.hint, Date.now(),
    ).run();
  }

  return c.json({ ok: true, data: { ...result, word_id: wordId } });
});

export default ai;
