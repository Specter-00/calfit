import { useEffect, useRef, useState } from 'react'
import { MENUS, PARTS, ytUrl, type Mode, type Part } from '../menus'
import { addLift, addSession, lastLift, today, uid, weekSessionDays } from '../store'
import { Icon } from './ui'

const REST = 60

export default function Train({ onChange }: { onChange: () => void }) {
  const [mode, setMode] = useState<Mode>('burn')
  const [part, setPart] = useState<Part>('belly')
  const [saved, setSaved] = useState(false)
  const [log, setLog] = useState<{ ex: string; kg: string; reps: string } | null>(null)
  const [left, setLeft] = useState<number | null>(null)
  const tick = useRef<number>()

  useEffect(() => {
    if (left == null) return
    if (left <= 0) {
      navigator.vibrate?.([90, 60, 90])
      setLeft(null)
      return
    }
    tick.current = window.setTimeout(() => setLeft((v) => (v == null ? v : v - 1)), 1000)
    return () => clearTimeout(tick.current)
  }, [left])

  const menu = MENUS[mode][part]
  const doneToday = weekSessionDays().has(today())

  return (
    <>
      <div className="seg" role="group" aria-label="目的">
        <button aria-pressed={mode === 'burn'} onClick={() => setMode('burn')}>
          脂肪を減らす
        </button>
        <button aria-pressed={mode === 'build'} onClick={() => setMode('build')}>
          筋肉をつける
        </button>
      </div>

      <div className="label">部位を選ぶ</div>
      <div className="chips" style={{ marginBottom: 18 }}>
        {PARTS.map((p) => (
          <button
            key={p.id}
            className="chip"
            aria-pressed={part === p.id}
            onClick={() => {
              setPart(p.id)
              setSaved(false)
            }}
          >
            {p.label}
          </button>
        ))}
      </div>

      {menu.note && <p className="note">{menu.note}</p>}

      <div className="card">
        {menu.ex.map((e) => {
          const prev = lastLift(e.name)
          return (
            <div className="ex" key={e.name}>
              <h4>
                {e.name}
                <em>{e.sets}</em>
              </h4>
              <p>{e.cue}</p>
              <div className="exrow">
                <a className="yt" href={ytUrl(e.q)} target="_blank" rel="noopener noreferrer">
                  {Icon.play} フォーム動画
                </a>
                <button
                  className="yt"
                  onClick={() =>
                    setLog({
                      ex: e.name,
                      kg: prev ? String(prev.kg) : '',
                      reps: prev ? String(prev.reps) : '',
                    })
                  }
                >
                  {prev ? `前回 ${prev.kg}kg × ${prev.reps}` : '重さを記録'}
                </button>
              </div>
            </div>
          )
        })}
      </div>

      <div className="row">
        <button className="btn" onClick={() => setLeft(REST)}>
          休憩 {REST}秒
        </button>
        <button
          className="btn brass"
          disabled={saved}
          onClick={() => {
            addSession({ id: uid(), d: today(), part, mode })
            navigator.vibrate?.(20)
            setSaved(true)
            onChange()
          }}
        >
          {saved ? '記録しました' : doneToday ? 'もう1本やった' : 'やった、と記録する'}
        </button>
      </div>

      <p className="note" style={{ marginTop: 16, borderColor: 'var(--line)' }}>
        週3回でも十分です。痛みが出る種目は飛ばして、翌週に重さか回数を「ひとつだけ」足していきましょう。
      </p>

      {left != null && (
        <div className="timerbar" role="status">
          <span className="t">{String(left).padStart(2, '0')}</span>
          <span className="l">休憩中</span>
          <button onClick={() => setLeft(null)}>とめる</button>
        </div>
      )}

      {log && (
        <div className="scrim" onClick={() => setLog(null)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <h3>{log.ex}</h3>
            <div className="liftrow">
              <label>
                <span>重さ kg</span>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.5"
                  value={log.kg}
                  onChange={(e) => setLog({ ...log, kg: e.target.value })}
                />
              </label>
              <label>
                <span>回数</span>
                <input
                  type="number"
                  inputMode="numeric"
                  value={log.reps}
                  onChange={(e) => setLog({ ...log, reps: e.target.value })}
                />
              </label>
            </div>
            <button
              className="btn brass wide"
              style={{ marginTop: 16 }}
              onClick={() => {
                const kg = parseFloat(log.kg)
                const reps = parseInt(log.reps, 10)
                if (Number.isFinite(kg) && Number.isFinite(reps)) {
                  addLift({ d: today(), ex: log.ex, kg, reps })
                  onChange()
                }
                setLog(null)
              }}
            >
              保存する
            </button>
            <button className="btn ghost wide" onClick={() => setLog(null)}>
              やめる
            </button>
          </div>
        </div>
      )}
    </>
  )
}
