import { useMemo, useState } from 'react'
import { readImage } from '../ai'
import {
  addFavMeal,
  addMeal,
  getFavMeals,
  getMeals,
  patchMeal,
  putPhoto,
  removeFavMeal,
  removeMeal,
  shrink,
  today,
  toggleProtein,
  uid,
  logFavMeal,
} from '../store'
import { Icon, useCamera, usePhotoUrl } from './ui'

export default function Meals({ rev, onChange }: { rev: number; onChange: () => void }) {
  const meals = useMemo(() => getMeals(), [rev])
  const favs = useMemo(() => getFavMeals(), [rev])
  const [naming, setNaming] = useState<{ id: string; name: string } | null>(null)

  const cam = useCamera(async (file) => {
    const blob = await shrink(file)
    const id = await putPhoto(blob)
    const mealId = uid()
    addMeal({ id: mealId, ts: Date.now(), d: today(), photo: id, protein: false })
    onChange()
    const r = await readImage(blob, 'meal')
    if (r) {
      patchMeal(mealId, { protein: !!r.protein, name: r.label || undefined })
      onChange()
    }
  })

  const days = useMemo(() => {
    const map = new Map<string, typeof meals>()
    for (const m of meals) map.set(m.d, [...(map.get(m.d) ?? []), m])
    return [...map.entries()]
  }, [meals])

  return (
    <>
      <button className="btn brass wide" onClick={cam.open}>
        食事を撮る
      </button>
      {cam.input}

      {favs.length > 0 && (
        <div className="card" style={{ marginTop: 12 }}>
          <div className="label">ブックマーク — タップで今日に記録</div>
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
                onContextMenu={(e) => {
                  e.preventDefault()
                  if (confirm(`${f.name} をブックマークから外しますか？`)) {
                    removeFavMeal(f.id)
                    onChange()
                  }
                }}
              >
                {Icon.star} {f.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <p className="note" style={{ marginTop: 14 }}>
        タップでPの切り替え、長押しで名前を付けてブックマーク。カロリーは数えません。
      </p>

      {days.length === 0 && (
        <p className="empty">
          まだ記録がありません。
          <br />
          いま食べるものから撮ってみましょう。
        </p>
      )}

      {days.map(([d, list]) => (
        <div key={d}>
          <div className="daylabel">
            {d.replaceAll('-', '.')} — P {list.filter((m) => m.protein).length}/{list.length}
          </div>
          <div className="grid">
            {list.map((m) => (
              <MealCell
                key={m.id}
                photo={m.photo}
                name={m.name}
                protein={m.protein}
                time={new Date(m.ts).toTimeString().slice(0, 5)}
                onTap={() => {
                  toggleProtein(m.id)
                  onChange()
                }}
                onHold={() => setNaming({ id: m.id, name: m.name ?? '' })}
              />
            ))}
          </div>
        </div>
      ))}

      {naming && (
        <div className="scrim" onClick={() => setNaming(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>名前を付けてブックマーク</h3>
            <div className="addrow" style={{ marginTop: 0 }}>
              <input
                autoFocus
                value={naming.name}
                placeholder="鶏むねと島豆腐の定食"
                onChange={(e) => setNaming({ ...naming, name: e.target.value })}
              />
            </div>
            <button
              className="btn brass wide"
              style={{ marginTop: 16 }}
              onClick={() => {
                const n = naming.name.trim()
                if (n) {
                  patchMeal(naming.id, { name: n })
                  addFavMeal(n)
                  onChange()
                }
                setNaming(null)
              }}
            >
              ブックマークに追加
            </button>
            <button
              className="btn ghost wide"
              onClick={() => {
                if (confirm('この記録を削除しますか？')) {
                  removeMeal(naming.id)
                  onChange()
                }
                setNaming(null)
              }}
            >
              この記録を削除
            </button>
          </div>
        </div>
      )}
    </>
  )
}

function MealCell({
  photo,
  name,
  protein,
  time,
  onTap,
  onHold,
}: {
  photo?: string
  name?: string
  protein: boolean
  time: string
  onTap: () => void
  onHold: () => void
}) {
  const url = usePhotoUrl(photo)
  let timer: number | undefined
  return (
    <button
      className="shot"
      aria-pressed={protein}
      onClick={onTap}
      onPointerDown={() => (timer = window.setTimeout(onHold, 550))}
      onPointerUp={() => clearTimeout(timer)}
      onPointerLeave={() => clearTimeout(timer)}
      aria-label={`${time} ${name ?? '食事'}${protein ? '（タンパク質あり）' : ''}`}
    >
      {url ? <img src={url} alt="" loading="lazy" /> : <span className="nn">{name ?? ''}</span>}
      <span className="tag">{protein ? `P ${time}` : time}</span>
    </button>
  )
}
