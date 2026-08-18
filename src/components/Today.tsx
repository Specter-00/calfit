import { useEffect, useMemo, useState } from 'react'
import { readImage, readSupp, type SuppResult } from '../ai'
import { quoteOfDay } from '../quotes'
import {
  addMeal,
  addSupp,
  addWater,
  getCups,
  getFavMeals,
  getMeals,
  getSupps,
  getWeights,
  logFavMeal,
  monthDelta,
  putPhoto,
  putWeight,
  patchSupp,
  removeSupp,
  setCups,
  shrink,
  streak,
  suppTaken,
  today,
  toggleProtein,
  toggleSupp,
  toKey,
  uid,
  waterOf,
  WATER_GOAL,
  weekSessionDays,
} from '../store'
import { Icon, Shot, usePicker, usePhotoUrl } from './ui'

function PlateRing({ done }: { done: boolean[] }) {
  const R = 74
  const C = 88
  const seg = 360 / 7
  const arc = (i: number) => {
    const p = (a: number) => [
      C + R * Math.cos((a * Math.PI) / 180),
      C + R * Math.sin((a * Math.PI) / 180),
    ]
    const [x0, y0] = p(-90 + i * seg + 2.6)
    const [x1, y1] = p(-90 + (i + 1) * seg - 2.6)
    return `M${x0.toFixed(1)} ${y0.toFixed(1)} A${R} ${R} 0 0 1 ${x1.toFixed(1)} ${y1.toFixed(1)}`
  }
  return (
    <svg width="176" height="176" viewBox="0 0 176 176" aria-hidden="true">
      {done.map((on, i) => (
        <path
          key={i}
          d={arc(i)}
          stroke={on ? 'var(--brass)' : 'var(--line)'}
          strokeWidth={on ? 7 : 4}
          strokeLinecap="round"
          fill="none"
        />
      ))}
    </svg>
  )
}

type Pending = { photo?: string; kg: string; reading: boolean; read?: boolean }

export default function Today({ rev, onChange }: { rev: number; onChange: () => void }) {
  const [pending, setPending] = useState<Pending | null>(null)
  const [suppInput, setSuppInput] = useState('')
  const [reading, setReading] = useState(false)
  const [draft, setDraft] = useState<(SuppResult & { id?: string }) | null>(null)
  const [openSupp, setOpenSupp] = useState<string | null>(null)
  const [cupEdit, setCupEdit] = useState<string | null>(null)
  const [freeMl, setFreeMl] = useState('')
  const [hint, setHint] = useState(false)

  const weights = useMemo(() => getWeights(), [rev])
  const meals = useMemo(() => getMeals().filter((m) => m.d === today()), [rev])
  const sessionDays = useMemo(() => weekSessionDays(), [rev])
  const days = useMemo(() => streak(), [rev])
  const md = useMemo(() => monthDelta(), [rev])
  const ml = useMemo(() => waterOf(), [rev])
  const supps = useMemo(() => getSupps(), [rev])
  const cups = useMemo(() => getCups(), [rev])
  const favs = useMemo(() => getFavMeals(), [rev])
  const quote = useMemo(() => quoteOfDay(), [])

  useEffect(() => {
    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true
    setHint(!standalone && localStorage.getItem('calfit.hint') !== 'off')
  }, [])

  const last7 = Array.from({ length: 7 }, (_, i) => {
    const d = new Date()
    d.setDate(d.getDate() - (6 - i))
    return d
  })

  const latest = weights.at(-1)

  const weightPick = usePicker(async (file) => {
    const blob = await shrink(file)
    const id = await putPhoto(blob)
    setPending({ photo: id, kg: latest ? latest.kg.toFixed(1) : '', reading: true })
    const r = await readImage(blob, 'weight')
    setPending((p) =>
      p ? { ...p, reading: false, read: !!r?.kg, kg: r?.kg ? r.kg.toFixed(1) : p.kg } : p,
    )
  })

  const mealPick = usePicker(async (file) => {
    const blob = await shrink(file)
    const id = await putPhoto(blob)
    const mealId = uid()
    addMeal({ id: mealId, ts: Date.now(), d: today(), photo: id, protein: false })
    onChange()
    const r = await readImage(blob, 'meal')
    if (r?.protein) {
      toggleProtein(mealId)
      onChange()
    }
  })

  function saveWeight() {
    const kg = parseFloat(pending?.kg ?? '')
    if (!Number.isFinite(kg) || kg <= 0) return
    putWeight({ d: today(), kg: Math.round(kg * 10) / 10, photo: pending?.photo })
    navigator.vibrate?.(20)
    setPending(null)
    onChange()
  }

  const step = (n: number) =>
    setPending((p) =>
      p
        ? {
            ...p,
            kg: (Math.round(((parseFloat(p.kg) || latest?.kg || 60) + n) * 10) / 10).toFixed(1),
          }
        : p,
    )

  return (
    <>
      <div className="card">
        <div className="plate">
          <PlateRing done={last7.map((d) => sessionDays.has(toKey(d)))} />
          <div className="mid">
            {latest ? (
              <>
                <div className="kg">
                  {latest.kg.toFixed(1)}
                  <span>kg</span>
                </div>
                <div className="delta">
                  {md ? (
                    <>
                      月はじめから{' '}
                      <b className={md.diff < 0 ? 'down' : undefined}>
                        {md.diff > 0 ? '+' : md.diff < 0 ? '−' : '±'}
                        {Math.abs(md.diff).toFixed(1)}
                      </b>{' '}
                      kg
                    </>
                  ) : (
                    '今月の基準になりました'
                  )}
                </div>
              </>
            ) : (
              <div className="none">
                体重計を撮って
                <br />
                はじめる
              </div>
            )}
          </div>
        </div>

        <p className="quote">{quote.text}</p>
        {days > 1 && <div className="streak">{days}日つづけて記録中</div>}

        <div className="row" style={{ marginTop: 16 }}>
          <button className="btn brass" onClick={weightPick.open}>
            体重を記録
          </button>
          <button className="btn" onClick={mealPick.open}>
            食事を記録
          </button>
        </div>
        {weightPick.input}
        {mealPick.input}
      </div>

      <div className="card">
        <div className="label">
          きょうの水分
          <span className="r">
            <button className="mini" onClick={() => setCupEdit(cups.join(', '))}>
              量を変える
            </button>
          </span>
        </div>
        <div className="water">
          <span className="v">{(ml / 1000).toFixed(1)}</span>
          <span className="u">L</span>
          <span className="bar">
            <i style={{ width: `${Math.min(100, (ml / WATER_GOAL) * 100)}%` }} />
          </span>
        </div>
        <div className="chips">
          {cups.map((c) => (
            <button
              key={c}
              className="chip"
              onClick={() => {
                addWater(c)
                navigator.vibrate?.(12)
                onChange()
              }}
            >
              ＋{c}
            </button>
          ))}
          <button
            className="chip q"
            onClick={() => {
              addWater(-(cups[0] ?? 200))
              onChange()
            }}
          >
            −{cups[0] ?? 200}
          </button>
        </div>
      </div>

      <div className="card">
        <div className="label">きょうのサプリ</div>
        {supps.length === 0 ? (
          <p className="empty" style={{ padding: '6px 0 14px' }}>
            商品URLか名前を入れて登録すると、
            <br />
            毎日ワンタップで記録できます。
          </p>
        ) : (
          supps.map((sp) => {
            const on = suppTaken(sp.id)
            const open = openSupp === sp.id
            return (
              <div key={sp.id}>
                <button
                  className="supp"
                  aria-pressed={on}
                  onClick={() => {
                    toggleSupp(sp.id)
                    navigator.vibrate?.(12)
                    onChange()
                  }}
                >
                  <span className="dot">{on ? '✓' : ''}</span>
                  <span className="nm">
                    {sp.name}
                    {sp.serving && <em className="sv"> {sp.serving}</em>}
                  </span>
                  <span
                    className="x"
                    role="button"
                    aria-label={`${sp.name}の詳細`}
                    onClick={(e) => {
                      e.stopPropagation()
                      setOpenSupp(open ? null : sp.id)
                    }}
                  >
                    {open ? '閉じる' : '成分'}
                  </span>
                </button>
                {open && (
                  <div className="ingr">
                    {sp.ingredients?.length ? (
                      <ul>
                        {sp.ingredients.map((g) => (
                          <li key={g.name}>
                            <span>{g.name}</span>
                            <b>{g.amount || '—'}</b>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="empty" style={{ padding: '4px 0 10px' }}>
                        成分の記録はまだありません。
                      </p>
                    )}
                    <div className="row">
                      <button
                        className="btn ghost"
                        onClick={() => setDraft({ ...sp, id: sp.id })}
                      >
                        編集する
                      </button>
                      <button
                        className="btn ghost"
                        onClick={() => {
                          if (confirm(`${sp.name} を登録から外しますか？`)) {
                            removeSupp(sp.id)
                            setOpenSupp(null)
                            onChange()
                          }
                        }}
                      >
                        登録を外す
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )
          })
        )}
        <div className="addrow">
          <input
            value={suppInput}
            placeholder="商品URLを貼る、または名前"
            onChange={(e) => setSuppInput(e.target.value)}
          />
          <button
            disabled={reading || !suppInput.trim()}
            onClick={async () => {
              const v = suppInput.trim()
              if (!v) return
              const looksUrl = /^https?:\/\//.test(v)
              setReading(true)
              const r = await readSupp(v)
              setReading(false)
              if (r?.name) {
                setDraft({ ...r, url: looksUrl ? v : undefined })
              } else {
                // 読み取れなければ、入力をそのまま名前として下書きにする
                setDraft({ name: looksUrl ? '' : v, ingredients: [], url: looksUrl ? v : undefined })
              }
              setSuppInput('')
            }}
          >
            {reading ? '調査中…' : '登録'}
          </button>
        </div>
        <p className="fine">
          URLからは商品を検索して成分表を組み立てます。中身は必ずラベルで確認してください。
        </p>
      </div>

      {favs.length > 0 && (
        <div className="card">
          <div className="label">よく食べるもの — タップで記録</div>
          <div className="chips">
            {favs.map((f) => (
              <button
                key={f.id}
                className="chip"
                onClick={() => {
                  logFavMeal(f.name)
                  navigator.vibrate?.(12)
                  onChange()
                }}
              >
                {Icon.star} {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="card">
        <div className="label">
          きょうの食事
          <span className="r">
            {meals.length > 0 && `P ${meals.filter((m) => m.protein).length}/${meals.length}`}
          </span>
        </div>
        {meals.length === 0 ? (
          <p className="empty" style={{ padding: '10px 0' }}>
            撮るだけで記録されます。
            <br />
            数える必要はありません。
          </p>
        ) : (
          <div className="grid">
            {meals.map((m) => (
              <Shot key={m.id} id={m.photo} name={m.name} tag={m.protein ? 'P' : undefined} />
            ))}
          </div>
        )}
      </div>

      {hint && (
        <div className="card hintbar">
          <span>
            共有 → <strong>ホーム画面に追加</strong> でアプリとして開けます
          </span>
          <button
            onClick={() => {
              localStorage.setItem('calfit.hint', 'off')
              setHint(false)
            }}
            aria-label="ヒントを閉じる"
          >
            ×
          </button>
        </div>
      )}

      {cupEdit !== null && (
        <div className="scrim" onClick={() => setCupEdit(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>ボタンの量を決める</h3>
            <div className="addrow" style={{ marginTop: 0 }}>
              <input
                autoFocus
                inputMode="numeric"
                value={cupEdit}
                placeholder="200, 350, 500"
                onChange={(e) => setCupEdit(e.target.value)}
              />
            </div>
            <p className="fine">カンマ区切りでml。最大5つまで。</p>
            <div className="addrow">
              <input
                inputMode="numeric"
                value={freeMl}
                placeholder="いま飲んだ量を直接入れる"
                onChange={(e) => setFreeMl(e.target.value)}
              />
              <button
                onClick={() => {
                  const n = parseInt(freeMl, 10)
                  if (Number.isFinite(n) && n > 0) {
                    addWater(n)
                    setFreeMl('')
                    setCupEdit(null)
                    onChange()
                  }
                }}
              >
                足す
              </button>
            </div>
            <button
              className="btn brass wide"
              style={{ marginTop: 16 }}
              onClick={() => {
                setCups(cupEdit.split(/[,、\s]+/).map((x) => parseInt(x, 10)))
                setCupEdit(null)
                onChange()
              }}
            >
              保存する
            </button>
            <button className="btn ghost wide" onClick={() => setCupEdit(null)}>
              やめる
            </button>
          </div>
        </div>
      )}

      {draft && (
        <div className="scrim" onClick={() => setDraft(null)}>
          <div className="sheet scroll" onClick={(e) => e.stopPropagation()}>
            <h3>{draft.id ? 'サプリを編集' : 'この内容で登録しますか？'}</h3>
            <div className="addrow" style={{ marginTop: 0 }}>
              <input
                value={draft.name ?? ''}
                placeholder="商品名"
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
              />
            </div>
            <div className="addrow">
              <input
                value={draft.serving ?? ''}
                placeholder="1回の目安（例: 2粒）"
                onChange={(e) => setDraft({ ...draft, serving: e.target.value })}
              />
            </div>
            {!!draft.ingredients?.length && (
              <div className="ingr" style={{ paddingTop: 12 }}>
                <ul>
                  {draft.ingredients.map((g) => (
                    <li key={g.name}>
                      <span>{g.name}</span>
                      <b>{g.amount || '—'}</b>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {draft.note && <p className="fine">{draft.note}</p>}
            <button
              className="btn brass wide"
              style={{ marginTop: 16 }}
              disabled={!draft.name?.trim()}
              onClick={() => {
                const { id, name, brand, serving, ingredients, url } = draft
                if (id) patchSupp(id, { name: name!.trim(), brand, serving, ingredients, url })
                else addSupp(name!.trim(), { brand, serving, ingredients, url })
                setDraft(null)
                onChange()
              }}
            >
              {draft.id ? '保存する' : '登録する'}
            </button>
            <button className="btn ghost wide" onClick={() => setDraft(null)}>
              やめる
            </button>
          </div>
        </div>
      )}

      {pending && (
        <div className="scrim" onClick={() => setPending(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>
              体重を入れる
              {pending.reading && <em className="reading"> 写真から読み取り中…</em>}
              {pending.read && <em className="reading ok"> 写真から入力しました</em>}
            </h3>
            {pending.photo && <PendingPreview id={pending.photo} />}
            <div className="stepper">
              <button onClick={() => step(-0.1)} aria-label="0.1減らす">
                −
              </button>
              <input
                type="number"
                inputMode="decimal"
                step="0.1"
                value={pending.kg}
                placeholder="00.0"
                onChange={(e) => setPending({ ...pending, kg: e.target.value })}
              />
              <button onClick={() => step(0.1)} aria-label="0.1増やす">
                ＋
              </button>
            </div>
            <button className="btn brass wide" style={{ marginTop: 18 }} onClick={saveWeight}>
              保存する
            </button>
            <button className="btn ghost wide" onClick={() => setPending(null)}>
              やめる
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function PendingPreview({ id }: { id: string }) {
  const url = usePhotoUrl(id)
  return url ? <img className="preview" src={url} alt="" /> : null
}
