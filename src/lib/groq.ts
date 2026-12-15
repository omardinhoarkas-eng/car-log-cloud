// Groq REST client (OpenAI-compatible). Key comes from VITE_GROQ_API_KEY in .env.local —
// never hardcoded. Missing key -> clear message, no request.
const API = 'https://api.groq.com/openai/v1'
const MODEL = 'openai/gpt-oss-120b'
const TRANSCRIBE_MODEL = 'whisper-large-v3'

export interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

export function groqKey(): string | null {
  return import.meta.env.VITE_GROQ_API_KEY || null
}

export async function groqChat(messages: ChatMessage[]): Promise<string> {
  const key = groqKey()
  if (!key) throw new Error('GROQ_MISSING_KEY')
  const res = await fetch(`${API}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: MODEL,
      messages,
      // gpt-oss-120b supports server-side browser_search: when the model needs
      // an up-to-date external fact (e.g. a car's official fuel economy) it
      // searches the web on Groq's side; no extra key or CORS path needed.
      tools: [{ type: 'browser_search' }],
    }),
  })
  if (!res.ok) throw new Error(`GROQ_HTTP_${res.status}`)
  const data = await res.json()
  return data.choices[0].message.content ?? ''
}

// MediaRecorder webm blobs work: Groq accepts webm. No language hint so Whisper auto-detects,
// since the app is bilingual (English + Arabic).
export async function groqTranscribe(blob: Blob): Promise<string> {
  const key = groqKey()
  if (!key) throw new Error('GROQ_MISSING_KEY')
  const form = new FormData()
  form.append('file', blob, 'recording.webm')
  form.append('model', TRANSCRIBE_MODEL)
  const res = await fetch(`${API}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}` },
    body: form,
  })
  if (!res.ok) throw new Error(`GROQ_HTTP_${res.status}`)
  const data = await res.json()
  const text: string = data.text ?? ''
  return text.trim()
}
