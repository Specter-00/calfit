import { useEffect, useState } from 'react'

/** 起動スプラッシュ。ロゴが出て、t の下がきらりと光ってからホームへ */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [out, setOut] = useState(false)

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const hold = reduced ? 350 : 1500
    // フォントが揃ってからロゴを見せる（最大600msで打ち切り）
    const ready = Promise.race([
      document.fonts?.ready ?? Promise.resolve(),
      new Promise((r) => setTimeout(r, 600)),
    ])
    let t2: number
    const t1 = window.setTimeout(() => {
      setOut(true)
      t2 = window.setTimeout(onDone, 320)
    }, hold)
    void ready
    return () => {
      clearTimeout(t1)
      clearTimeout(t2)
    }
  }, [onDone])

  return (
    <div className={`splash${out ? ' out' : ''}`} aria-hidden="true">
      <div className="logo">
        <span className="w">
          cal<b>fi</b>
          <em>
            t<i className="glint" />
          </em>
        </span>
      </div>
    </div>
  )
}
