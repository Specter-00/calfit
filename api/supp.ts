/**
 * サプリの成分整理（任意機能）
 * 商品URL または 商品名 を受け取り、ウェブ検索で調べた成分表をJSONで返します。
 *
 * 注意：Amazon等のページを直接取得しているわけではありません（規約・CORSの都合）。
 * URLから商品名を推測し、公開情報を検索して組み立てているので、内容は必ず現物のラベルで確認してください。
 */
export const config = { runtime: 'nodejs' }

const SYSTEM = `あなたはサプリメントのラベル情報を整理するアシスタントです。
与えられた商品URLまたは商品名について、web_searchで公開情報を調べ、次のJSONだけを返してください。

{"name":"商品名（30文字以内）","brand":"メーカー名","serving":"1回あたりの目安量（例: 2粒）","ingredients":[{"name":"成分名","amount":"1回あたりの量（例: 500mg）"}],"note":"補足があれば30文字以内、なければ空文字"}

ルール：
- ingredients は主要成分を最大10個。量が不明なら amount は空文字にする。
- 効果効能、健康上の助言、推奨摂取量の指示は書かない。ラベルに書かれている事実だけを整理する。
- 商品が特定できない場合は {"name":"","ingredients":[],"note":"特定できませんでした"} を返す。
- JSON以外は一切出力しない。前置きもコードブロックも不要。`

export default async function handler(req: Request) {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405)

  const key = process.env.ANTHROPIC_API_KEY
  if (!key) return json({ error: 'no_key' }, 501)

  try {
    const { input } = await req.json()
    if (!input || typeof input !== 'string') return json({ error: 'no_input' }, 400)

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-api-key': key,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-sonnet-5',
        max_tokens: 1200,
        system: SYSTEM,
        messages: [{ role: 'user', content: input.slice(0, 500) }],
        tools: [{ type: 'web_search_20250305', name: 'web_search' }],
      }),
    })

    if (!r.ok) return json({ error: 'upstream', status: r.status }, 502)

    const data = await r.json()
    const text: string = (data.content ?? [])
      .filter((b: { type: string }) => b.type === 'text')
      .map((b: { text: string }) => b.text)
      .join('')
      .trim()

    // 検索の説明文が混じることがあるので、最初のJSONオブジェクトだけ取り出す
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    if (start < 0 || end < 0) return json({ error: 'parse' }, 502)

    return json(JSON.parse(text.slice(start, end + 1)))
  } catch {
    return json({ error: 'parse' }, 502)
  }
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } })
