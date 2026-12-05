import { useEffect, useState } from 'react'
import ActivityPage from './ActivityPage'
import TicketPage from './TicketPage'

type Page = 'activity' | 'tickets'

function readPage(): Page {
  return window.location.pathname.startsWith('/tickets') ? 'tickets' : 'activity'
}

export default function App() {
  const [page, setPage] = useState<Page>(readPage)

  useEffect(() => {
    const onPop = () => setPage(readPage())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  function go(next: Page) {
    window.history.pushState(null, '', next === 'tickets' ? '/tickets' : '/')
    setPage(next)
  }

  return (
    <div className="layout">
      <aside className="sidebar">
        <h1 className="brand">活动运营中心</h1>
        <button
          className={`nav-item ${page === 'activity' ? 'active' : ''}`}
          onClick={() => go('activity')}
        >
          活动列表
        </button>
        <button
          className={`nav-item ${page === 'tickets' ? 'active' : ''}`}
          onClick={() => go('tickets')}
        >
          工单中心
        </button>
        <button className="nav-item">数据概览</button>
        <button className="nav-item">活动配置</button>
      </aside>
      <main className="content">
        {page === 'activity' ? <ActivityPage /> : <TicketPage />}
      </main>
    </div>
  )
}
