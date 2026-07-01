import Anthropic from '@anthropic-ai/sdk';

// Model is configurable; defaults to a current, capable Claude model well suited
// to a short conversational budgeting helper.
const MODEL = process.env.ANTHROPIC_MODEL || 'claude-sonnet-5';
const API_KEY = process.env.ANTHROPIC_API_KEY || '';

const client = API_KEY ? new Anthropic({ apiKey: API_KEY }) : null;

export function chatAvailable() {
  return Boolean(client);
}

// `system` is the grounded budget context built on the client. `messages` is the
// running EN/FR conversation ([{role:'user'|'assistant', content}]). Returns the
// assistant's reply text.
export async function complete({ system, messages }) {
  if (!client) {
    const err = new Error('offline');
    err.code = 'offline';
    throw err;
  }
  const resp = await client.messages.create({
    model: MODEL,
    max_tokens: 700,
    system,
    messages: messages.map((m) => ({
      role: m.role === 'assistant' ? 'assistant' : 'user',
      content: String(m.content ?? ''),
    })),
  });
  return resp.content
    .filter((block) => block.type === 'text')
    .map((block) => block.text)
    .join('')
    .trim();
}
