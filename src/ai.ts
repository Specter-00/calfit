export type ReadResult = { kg?: number | null; label?: string; protein?: boolean }

const toBase64 = (blob: Blob) =>
  new Promise<string>((res, rej) => {
    const r = new FileReader()
    r.onload = () => res(String(r.result).split(',')[1])
    r.onerror = () => rej(new Error('read'))
    r.readAsDataURL(blob)
  })

/**
 * 写真を /api/read に投げて読み取る。
 * APIキー未設定・オフライン・失敗時は null を返すだけ（アプリは手入力で通常どおり動く）。
 */
export async function readImage(blob: Blob, kind: 'weight' | 'meal'): Promise<ReadResult | null> {
  try {
    const r = await fetch('/api/read', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ image: await toBase64(blob), media_type: 'image/jpeg', kind }),
    })
    if (!r.ok) return null
    const j = (await r.json()) as ReadResult & { error?: string }
    return j.error ? null : j
  } catch {
    return null
  }
}

export type SuppResult = {
  name?: string
  brand?: string
  serving?: string
  ingredients?: { name: string; amount?: string }[]
  note?: string
  url?: string
}

/**
 * 商品URL（またはサプリ名）から成分を整理する。
 * サーバー側でウェブ検索して組み立てるため、APIキー未設定なら null。
 */
export async function readSupp(input: string): Promise<SuppResult | null> {
  try {
    const r = await fetch('/api/supp', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ input }),
    })
    if (!r.ok) return null
    const j = (await r.json()) as SuppResult & { error?: string }
    return j.error ? null : j
  } catch {
    return null
  }
}
