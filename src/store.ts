export type Weight = { d: string; kg: number; photo?: string }
export type Meal = {
  id: string
  ts: number
  d: string
  photo?: string
  name?: string
  protein: boolean
}
export type Session = { id: string; d: string; part: string; mode: string }
export type Lift = { d: string; ex: string; kg: number; reps: number }
export type Water = { d: string; ml: number }
export type SuppIngredient = { name: string; amount?: string }
export type Supp = {
  id: string
  name: string
  brand?: string
  serving?: string
  ingredients?: SuppIngredient[]
  url?: string
}
export type FavMeal = { id: string; name: string }

const K = {
  w: 'calfit.weights',
  m: 'calfit.meals',
  s: 'calfit.sessions',
  l: 'calfit.lifts',
  aq: 'calfit.water',
  sp: 'calfit.supps',
  spl: 'calfit.supplog',
  fm: 'calfit.favmeals',
  cu: 'calfit.cups',
}

function load<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T[]) : []
  } catch {
    return []
  }
}
function save<T>(key: string, v: T[]) {
  localStorage.setItem(key, JSON.stringify(v))
}

export const today = () => toKey(new Date())
export const toKey = (dt: Date) =>
  `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
export const uid = () => Math.random().toString(36).slice(2, 10)

/* ---------- weights ---------- */
export const getWeights = () => load<Weight>(K.w).sort((a, b) => a.d.localeCompare(b.d))
export function putWeight(w: Weight) {
  const all = getWeights().filter((x) => x.d !== w.d)
  all.push(w)
  save(K.w, all)
}

/** 7日移動平均（体重は日々ぶれるため） */
export function movingAvg(list: Weight[], span = 7) {
  return list.map((w, i) => {
    const slice = list.slice(Math.max(0, i - span + 1), i + 1)
    return { d: w.d, kg: slice.reduce((s, x) => s + x.kg, 0) / slice.length }
  })
}

/** 今月の最初の記録との差。基準がなければ null */
export function monthDelta() {
  const all = getWeights()
  const last = all.at(-1)
  if (!last) return null
  const prefix = last.d.slice(0, 8)
  const first = all.find((w) => w.d.startsWith(prefix))
  if (!first || first.d === last.d) return null
  return { diff: last.kg - first.kg, base: first.kg, baseDay: first.d }
}

/* ---------- meals ---------- */
export const getMeals = () => load<Meal>(K.m).sort((a, b) => b.ts - a.ts)
export function addMeal(m: Meal) {
  save(K.m, [m, ...getMeals()])
}
export function removeMeal(id: string) {
  const m = getMeals().find((x) => x.id === id)
  if (m?.photo) void delPhoto(m.photo)
  save(
    K.m,
    getMeals().filter((x) => x.id !== id),
  )
}
export function patchMeal(id: string, patch: Partial<Meal>) {
  save(
    K.m,
    getMeals().map((x) => (x.id === id ? { ...x, ...patch } : x)),
  )
}
export function toggleProtein(id: string) {
  const m = getMeals().find((x) => x.id === id)
  if (m) patchMeal(id, { protein: !m.protein })
}

/* ---------- water ---------- */
export const getWaterAll = () => load<Water>(K.aq)
export const waterOf = (d = today()) => getWaterAll().find((w) => w.d === d)?.ml ?? 0
export function addWater(ml: number, d = today()) {
  const rest = getWaterAll().filter((w) => w.d !== d)
  const next = Math.max(0, waterOf(d) + ml)
  save(K.aq, [...rest, { d, ml: next }])
  return next
}

/* ---------- サプリ（登録＝ブックマーク／毎日タップで記録） ---------- */
export const getSupps = () => load<Supp>(K.sp)
export function addSupp(name: string, extra: Partial<Supp> = {}) {
  const n = name.trim()
  if (!n) return
  const dup = getSupps().find((s) => s.name === n)
  if (dup) {
    patchSupp(dup.id, extra)
    return
  }
  save(K.sp, [...getSupps(), { id: uid(), name: n, ...extra }])
}
export function patchSupp(id: string, patch: Partial<Supp>) {
  save(
    K.sp,
    getSupps().map((s) => (s.id === id ? { ...s, ...patch } : s)),
  )
}
export function removeSupp(id: string) {
  save(
    K.sp,
    getSupps().filter((s) => s.id !== id),
  )
}
export const getSuppLog = () => load<{ d: string; id: string }>(K.spl)
export const suppTaken = (id: string, d = today()) =>
  getSuppLog().some((l) => l.d === d && l.id === id)
export function toggleSupp(id: string, d = today()) {
  const log = getSuppLog()
  const hit = log.some((l) => l.d === d && l.id === id)
  save(K.spl, hit ? log.filter((l) => !(l.d === d && l.id === id)) : [...log, { d, id }])
}

/* ---------- 水分のカスタム量 ---------- */
export const DEFAULT_CUPS = [200, 350, 500]
export function getCups(): number[] {
  try {
    const raw = localStorage.getItem(K.cu)
    const v = raw ? (JSON.parse(raw) as number[]) : null
    return Array.isArray(v) && v.length ? v : DEFAULT_CUPS
  } catch {
    return DEFAULT_CUPS
  }
}
export function setCups(list: number[]) {
  const clean = [...new Set(list.filter((n) => Number.isFinite(n) && n > 0 && n <= 3000))]
    .sort((a, b) => a - b)
    .slice(0, 5)
  localStorage.setItem(K.cu, JSON.stringify(clean.length ? clean : DEFAULT_CUPS))
}

/** 1日の目標水分量（バーの満タン） */
export const WATER_GOAL = 2000

/* ---------- よく食べるもの（ブックマーク） ---------- */
export const getFavMeals = () => load<FavMeal>(K.fm)
export function addFavMeal(name: string) {
  const n = name.trim()
  if (!n || getFavMeals().some((f) => f.name === n)) return
  save(K.fm, [...getFavMeals(), { id: uid(), name: n }])
}
export function removeFavMeal(id: string) {
  save(
    K.fm,
    getFavMeals().filter((f) => f.id !== id),
  )
}
/** ブックマークから、写真なしで今日の食事に1件足す */
export function logFavMeal(name: string, protein = false) {
  addMeal({ id: uid(), ts: Date.now(), d: today(), name, protein })
}

/* ---------- sessions / lifts ---------- */
export const getSessions = () => load<Session>(K.s)
export function addSession(s: Session) {
  save(K.s, [...getSessions(), s])
}
export function weekSessionDays() {
  const days = new Set<string>()
  const from = new Date()
  from.setDate(from.getDate() - 6)
  for (const s of getSessions()) if (s.d >= toKey(from)) days.add(s.d)
  return days
}
export const getLifts = () => load<Lift>(K.l)
export function addLift(l: Lift) {
  save(K.l, [...getLifts(), l])
}
export function lastLift(ex: string) {
  return getLifts()
    .filter((l) => l.ex === ex)
    .at(-1)
}

/** 体重を記録した連続日数 */
export function streak() {
  const days = new Set(getWeights().map((w) => w.d))
  const cur = new Date()
  if (!days.has(toKey(cur))) {
    cur.setDate(cur.getDate() - 1)
    if (!days.has(toKey(cur))) return 0
  }
  let n = 0
  while (days.has(toKey(cur))) {
    n++
    cur.setDate(cur.getDate() - 1)
  }
  return n
}

/** 直近7日のまとめ */
export function weekSummary() {
  const from = new Date()
  from.setDate(from.getDate() - 6)
  const key = toKey(from)
  const meals = getMeals().filter((m) => m.d >= key)
  const water = getWaterAll().filter((w) => w.d >= key)
  return {
    sessions: weekSessionDays().size,
    meals: meals.length,
    proteinRate: meals.length
      ? Math.round((meals.filter((m) => m.protein).length / meals.length) * 100)
      : null,
    waterAvg: water.length ? Math.round(water.reduce((s, w) => s + w.ml, 0) / water.length) : null,
  }
}

/* ---------- photos (IndexedDB) ---------- */
const DB = 'calfit-photos'
function open(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore('p')
    r.onsuccess = () => res(r.result)
    r.onerror = () => rej(r.error)
  })
}
async function tx(mode: IDBTransactionMode) {
  const db = await open()
  return db.transaction('p', mode).objectStore('p')
}
export async function putPhoto(blob: Blob) {
  const id = uid()
  const store = await tx('readwrite')
  store.put(blob, id)
  return id
}
export async function getPhoto(id: string): Promise<Blob | undefined> {
  const store = await tx('readonly')
  return new Promise((res) => {
    const r = store.get(id)
    r.onsuccess = () => res(r.result as Blob | undefined)
    r.onerror = () => res(undefined)
  })
}
export async function delPhoto(id: string) {
  const store = await tx('readwrite')
  store.delete(id)
}

/** 長辺1200pxまで縮小してJPEGに */
export function shrink(file: File, max = 1200, quality = 0.72): Promise<Blob> {
  return new Promise((res, rej) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height))
      const c = document.createElement('canvas')
      c.width = Math.round(img.width * scale)
      c.height = Math.round(img.height * scale)
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height)
      URL.revokeObjectURL(url)
      c.toBlob((b) => (b ? res(b) : rej(new Error('canvas'))), 'image/jpeg', quality)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      rej(new Error('image'))
    }
    img.src = url
  })
}

/* ---------- backup ---------- */
export function exportJson() {
  return JSON.stringify(
    {
      v: 3,
      weights: getWeights(),
      meals: getMeals(),
      sessions: getSessions(),
      lifts: getLifts(),
      water: getWaterAll(),
      supps: getSupps(),
      supplog: getSuppLog(),
      favmeals: getFavMeals(),
      cups: getCups(),
    },
    null,
    2,
  )
}
export function importJson(text: string) {
  const j = JSON.parse(text)
  const pairs: [string, unknown][] = [
    [K.w, j.weights],
    [K.m, j.meals],
    [K.s, j.sessions],
    [K.l, j.lifts],
    [K.aq, j.water],
    [K.sp, j.supps],
    [K.spl, j.supplog],
    [K.fm, j.favmeals],
  ]
  for (const [key, val] of pairs)
    if (Array.isArray(val)) localStorage.setItem(key, JSON.stringify(val))
  if (Array.isArray(j.cups)) setCups(j.cups as number[])
}
