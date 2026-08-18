/**
 * 写真の自動読み取り（任意機能）
 * Vercel の環境変数に ANTHROPIC_API_KEY を入れると有効になります。
 * 未設定でもアプリは壊れません（手入力にフォールバックします）。
 */
export const config = { runtime: 'nodejs' }

const PROMPTS = {
  weight: `体重計の表示を読み取ってください。数字が読めたら {"kg": 68.4} の形のJSONだけを返す。
小数点の位置に注意（多くの体重計は小数第1位まで）。読めない・体重計ではない場合は {"kg": null}。
JSON以外は一切出力しない。`,
  meal: `食事の写真です。次のJSONだけを返す：{"label":"料理名を10文字以内","protein":true/false}
protein は、肉・魚・卵・大豆製品（豆腐や納豆）・乳製品のいずれかが手のひら1枚分ほど写っていれば true。
判断できない場合は {"label":"","protein":false}。JSON以外は一切出力しない。`,
} as const

export default async function handler(req: Request) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return json({ error: 'no_key' }, 501)

  try {
    const { image, media_type = 'image/jpeg', kind = 'weight' } = await req.json()
    if (!image) return json({ error: 'no_image' }, 400)

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        // 安さ優先なら claude-haiku-4-5-20251001 に差し替え可
        model: 'claude-sonnet-5',
        max_tokens: 200,
        messages: [
          {
            role: 'user',
            content: [
              { type: 'image', source: { type: 'base64', media_type, data: image } },
              { type: 'text', text: PROMPTS[kind as keyof typeof PROMPTS] ?? PROMPTS.weight },
            ],
          },
        ],
      }),
    })

    if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)

    const data = await r.json()
    const text = (data.content ?? [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('')
      .replace(/```json|```/g, '')
      .trim()

    return json(JSON.parse(text))
  } catch {
    return json({ error: 'parse' }, 502)
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
