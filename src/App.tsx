import { useCallback, useState } from 'react'
import Meals from './components/Meals'
import Splash from './components/Splash'
import Today from './components/Today'
import Train from './components/Train'
import Trend from './components/Trend'
import { Icon } from './components/ui'

type Tab = 'today' | 'meal' | 'train' | 'trend'

const TABS: { id: Tab; label: string; icon: JSX.Element }[] = [
  { id: 'today', label: 'きょう', icon: Icon.scale },
  { id: 'meal', label: '食事', icon: Icon.meal },
  { id: 'train', label: '鍛える', icon: Icon.train },
  { id: 'trend', label: '推移', icon: Icon.trend },
]

export default function App() {
  const [splash, setSplash] = useState(true)
  const hideSplash = useCallback(() => setSplash(false), [])
  const [tab, setTab] = useState<Tab>('today')
  const [rev, setRev] = useState(0)
  const refresh = () => setRev((n) => n + 1)

  const d = new Date()
  const date = `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`

  return (
    <div className="app">
      {splash && <Splash onDone={hideSplash} />}
      <header className="head">
        <span className="brand">
          cal<b>fit</b>
        </span>
        <span className="date">{date}</span>
      </header>

      <main>
        {tab === 'today' && <Today rev={rev} onChange={refresh} />}
        {tab === 'meal' && <Meals rev={rev} onChange={refresh} />}
        {tab === 'train' && <Train onChange={refresh} />}
        {tab === 'trend' && <Trend rev={rev} onChange={refresh} />}
      </main>

      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} aria-current={tab === t.id} onClick={() => setTab(t.id)}>
            {t.icon}
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
