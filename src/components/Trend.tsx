import { useMemo, useRef, useState } from 'react'
import {
  exportJson,
  getSessions,
  getWeights,
  importJson,
  monthDelta,
  movingAvg,
  weekSummary,
} from '../store'

const RANGES = [
  { d: 30, label: '30日' },
  { d: 90, label: '90日' },
  { d: 9999, label: 'すべて' },
]

export default function Trend({ rev, onChange }: { rev: number; onChange: () => void }) {
  const [range, setRange] = useState(30)
  const file = useRef<HTMLInputElement>(null)
  const all = useMemo(() => getWeights(), [rev])

  const from = new Date()
  from.setDate(from.getDate() - range)
  const list = range > 9000 ? all : all.filter((w) => new Date(w.d) >= from)
  const avg = movingAvg(all).filter((a) => list.some((w) => w.d === a.d))

  const nowAvg = avg.at(-1)?.kg
  const weekAgo = avg.at(-8)?.kg
  const monthAgo = avg.at(-29)?.kg
  const sessions = getSessions().length
  const wk = weekSummary()
  const md = monthDelta()

  return (
    <>
      <div className="seg" role="group" aria-label="期間">
        {RANGES.map((r) => (
          <button key={r.d} aria-pressed={range === r.d} onClick={() => setRange(r.d)}>
            {r.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="label">体重の推移 — 太い線が7日平均</div>
        {list.length < 2 ? (
          <p className="empty" style={{ padding: '20px 0' }}>
            2日ぶん記録すると線になります。
          </p>
        ) : (
          <Chart raw={list.map((w) => w.kg)} avg={avg.map((a) => a.kg)} />
        )}
      </div>

      <div className="card">
        <div className="stats">
          <div className="stat">
            <div className="label">今週の平均</div>
            <div className="v">
              {nowAvg ? nowAvg.toFixed(1) : '—'}
              <small>kg</small>
            </div>
          </div>
          <div className="stat">
            <div className="label">月はじめから</div>
            <div className="v" style={{ color: md && md.diff < 0 ? 'var(--sage)' : 'var(--text)' }}>
              {md ? `${md.diff > 0 ? '+' : md.diff < 0 ? '−' : '±'}${Math.abs(md.diff).toFixed(1)}` : '—'}
              <small>kg</small>
            </div>
          </div>
          <div className="stat">
            <div className="label">1週間で</div>
            <div className="v" style={{ color: change(nowAvg, weekAgo) }}>
              {fmt(nowAvg, weekAgo)}
              <small>kg</small>
            </div>
          </div>
          <div className="stat">
            <div className="label">30日前から</div>
            <div className="v" style={{ color: change(nowAvg, monthAgo) }}>
              {fmt(nowAvg, monthAgo)}
              <small>kg</small>
            </div>
          </div>
          <div className="stat">
            <div className="label">トレーニング</div>
            <div className="v">
              {sessions}
              <small>回</small>
            </div>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="label">この7日間</div>
        <p className="week">
          トレーニング <strong>{wk.sessions}日</strong> ／ 食事の記録 <strong>{wk.meals}枚</strong>
          {wk.proteinRate != null && (
            <>
              {' '}／ タンパク質 <strong>{wk.proteinRate}%</strong>
            </>
          )}
          {wk.waterAvg != null && (
            <>
              {' '}／ 水分 1日 <strong>{(wk.waterAvg / 1000).toFixed(1)}</strong>L
            </>
          )}
        </p>
      </div>

      <p className="note">
        基準は毎月1日の記録。体脂肪を落とすペースは1週間で体重の0.5〜1%くらいが現実的です。落ちない週があっても、7日平均が横ばいなら想定内。
      </p>

      <div className="row" style={{ marginTop: 18 }}>
        <button
          className="btn ghost"
          onClick={() => {
            const url = URL.createObjectURL(new Blob([exportJson()], { type: 'application/json' }))
            const a = document.createElement('a')
            a.href = url
            a.download = `calfit-${new Date().toISOString().slice(0, 10)}.json`
            a.click()
            URL.revokeObjectURL(url)
          }}
        >
          バックアップを保存
        </button>
        <button className="btn ghost" onClick={() => file.current?.click()}>
          復元する
        </button>
      </div>
      <input
        ref={file}
        className="hidden-input"
        type="file"
        accept="application/json"
        onChange={async (e) => {
          const f = e.target.files?.[0]
          e.target.value = ''
          if (!f) return
          try {
            importJson(await f.text())
            onChange()
          } catch {
            alert('このファイルは読み込めませんでした。書き出したJSONを選んでください。')
          }
        }}
      />
      <p className="note" style={{ marginTop: 12, borderColor: 'var(--line)' }}>
        記録はこの端末の中だけに保存されます。機種変更の前にバックアップを保存してください。
      </p>
    </>
  )
}

const fmt = (a?: number, b?: number) =>
  a != null && b != null ? `${a - b > 0 ? '+' : ''}${(a - b).toFixed(1)}` : '—'
const change = (a?: number, b?: number) =>
  a != null && b != null && a - b < 0 ? 'var(--sage)' : 'var(--text)'

function Chart({ raw, avg }: { raw: number[]; avg: number[] }) {
  const W = 320
  const H = 150
  const pad = 10
  const vals = [...raw, ...avg]
  const min = Math.min(...vals) - 0.4
  const max = Math.max(...vals) + 0.4
  const x = (i: number, n: number) => pad + (i / Math.max(1, n - 1)) * (W - pad * 2)
  const y = (v: number) => H - pad - ((v - min) / (max - min || 1)) * (H - pad * 2)
  const line = (arr: number[]) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(i, arr.length)} ${y(v)}`).join(' ')

  return (
    <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="img" aria-label="体重の推移">
      <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="var(--line)" strokeWidth="1" />
      <path d={line(raw)} fill="none" stroke="var(--line)" strokeWidth="1.4" />
      {raw.map((v, i) => (
        <circle key={i} cx={x(i, raw.length)} cy={y(v)} r="1.8" fill="var(--muted)" />
      ))}
      <path d={line(avg)} fill="none" stroke="var(--brass)" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}
