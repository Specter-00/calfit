import { useEffect, useRef, useState } from 'react'
import { getPhoto } from '../store'

/** IndexedDBの写真をobject URLにして返す */
export function usePhotoUrl(id?: string) {
  const [url, setUrl] = useState<string>()
  useEffect(() => {
    if (!id) return
    let dead = false
    let made: string | undefined
    getPhoto(id).then((blob) => {
      if (!blob || dead) return
      made = URL.createObjectURL(blob)
      setUrl(made)
    })
    return () => {
      dead = true
      if (made) URL.revokeObjectURL(made)
    }
  }, [id])
  return url
}

/** 写真タイル。写真がない記録（ブックマークから追加）は名前を表示 */
export function Shot({ id, name, tag }: { id?: string; name?: string; tag?: string }) {
  const url = usePhotoUrl(id)
  return (
    <div className="shot">
      {url ? <img src={url} alt="" loading="lazy" /> : <span className="nn">{name ?? ''}</span>}
      {tag && <span className="tag">{tag}</span>}
    </div>
  )
}

/**
 * 写真を選ぶための隠しinput。
 * capture を付けていないので、端末が「写真を撮る／ライブラリから選ぶ」を出してくれます。
 */
export function usePicker(onPick: (file: File) => void) {
  const ref = useRef<HTMLInputElement>(null)
  const input = (
    <input
      ref={ref}
      className="hidden-input"
      type="file"
      accept="image/*"
      onChange={(e) => {
        const f = e.target.files?.[0]
        e.target.value = ''
        if (f) onPick(f)
      }}
    />
  )
  return { input, open: () => ref.current?.click() }
}

export const Icon = {
  scale: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <rect x="3" y="4" width="18" height="16" rx="5" />
      <path d="M12 8v4" />
      <path d="M8.5 12h7" />
    </svg>
  ),
  meal: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <circle cx="12" cy="12" r="8.5" />
      <circle cx="12" cy="12" r="3.5" />
    </svg>
  ),
  train: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M3 9v6M6 7v10M18 7v10M21 9v6M6 12h12" />
    </svg>
  ),
  trend: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
      <path d="M4 17l5-6 4 3 7-8" />
    </svg>
  ),
  play: (
    <svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor">
      <path d="M8 5.5v13l11-6.5z" />
    </svg>
  ),
  star: (
    <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
      <path d="M12 3.6l2.5 5.2 5.5.7-4 3.9 1 5.5-5-2.8-5 2.8 1-5.5-4-3.9 5.5-.7z" />
    </svg>
  ),
}
