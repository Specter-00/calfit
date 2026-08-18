import { useEffect, useMemo, useState } from 'react'
import { readImage } from '../ai'
import { quoteOfDay } from '../quotes'
import {
  addMeal,
  addSupp,
  addWater,
  getFavMeals,
  getMeals,
  getSupps,
  getWeights,
  logFavMeal,
  monthDelta,
  putPhoto,
  putWeight,
  removeSupp,
  shrink,
  streak,
  suppTaken,
  today,
  toggleProtein,
  toggleSupp,
  toKey,
  uid,
  waterOf,
  weekSessionDays,
} from '../store'
import { Icon, Shot, useCamera, usePhotoUrl } from './ui'

const CUPS = [200, 350, 500]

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
  const [suppName, setSuppName] = useState('')
  const [hint, setHint] = useState(false)

  const weights = useMemo(() => getWeights(), [rev])
  const meals = useMemo(() => getMeals().filter((m) => m.d === today()), [rev])
  const sessionDays = useMemo(() => weekSessionDays(), [rev])
  const days = useMemo(() => streak(), [rev])
  const md = useMemo(() => monthDelta(), [rev])
  const ml = useMemo(() => waterOf(), [rev])
  const supps = useMemo(() => getSupps(), [rev])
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

  const weightCam = useCamera(async (file) => {
    const blob = await shrink(file)
    const id = await putPhoto(blob)
    setPending({ photo: id, kg: latest ? latest.kg.toFixed(1) : '', reading: true })
    const r = await readImage(blob, 'weight')
    setPending((p) =>
      p ? { ...p, reading: false, read: !!r?.kg, kg: r?.kg ? r.kg.toFixed(1) : p.kg } : p,
    )
  })

  const mealCam = useCamera(async (file) => {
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
          <button className="btn brass" onClick={weightCam.open}>
            体重を撮る
          </button>
          <button className="btn" onClick={mealCam.open}>
            食事を撮る
          </button>
        </div>
        {weightCam.input}
        {mealCam.input}
      </div>

      <div className="card">
        <div className="label">
          きょうの水分<span className="r">{ml >= 2000 ? '2L 到達' : ''}</span>
        </div>
        <div className="water">
          <span className="v">{(ml / 1000).toFixed(1)}</span>
          <span className="u">L</span>
          <span className="bar">
            <i style={{ width: `${Math.min(100, (ml / 2000) * 100)}%` }} />
          </span>
        </div>
        <div className="chips">
          {CUPS.map((c) => (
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
              addWater(-200)
              onChange()
            }}
          >
            −200
          </button>
        </div>
      </div>

      <div className="card">
        <div className="label">きょうのサプリ</div>
        {supps.length === 0 ? (
          <p className="empty" style={{ padding: '6px 0 14px' }}>
            飲んでいるものを登録すると、
            <br />
            毎日ワンタップで記録できます。
          </p>
        ) : (
          supps.map((s) => {
            const on = suppTaken(s.id)
            return (
              <button
                key={s.id}
                className="supp"
                aria-pressed={on}
                onClick={() => {
                  toggleSupp(s.id)
                  navigator.vibrate?.(12)
                  onChange()
                }}
              >
                <span className="dot">{on ? '✓' : ''}</span>
                <span className="nm">{s.name}</span>
                <span
                  className="x"
                  role="button"
                  aria-label={`${s.name}を削除`}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (confirm(`${s.name} を登録から外しますか？`)) {
                      removeSupp(s.id)
                      onChange()
                    }
                  }}
                >
                  ✕
                </span>
              </button>
            )
          })
        )}
        <div className="addrow">
          <input
            value={suppName}
            placeholder="プロテイン、ビタミンDなど"
            onChange={(e) => setSuppName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                addSupp(suppName)
                setSuppName('')
                onChange()
              }
            }}
          />
          <button
            onClick={() => {
              addSupp(suppName)
              setSuppName('')
              onChange()
            }}
          >
            登録
          </button>
        </div>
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
