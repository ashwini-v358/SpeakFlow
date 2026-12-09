import {
  AudioLines,
  FileAudio2,
  LayoutDashboard,
  Mic2,
  Settings2,
} from 'lucide-react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'

const navigation = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/record', label: 'Live transcription', icon: Mic2 },
  { to: '/history', label: 'Transcription history', icon: FileAudio2 },
]

function getSectionTitle(pathname) {
  if (pathname.startsWith('/record')) return 'Live transcription'
  if (pathname.startsWith('/history') || pathname.startsWith('/transcriptions/')) {
    return 'Transcription library'
  }
  return 'Overview'
}

export default function AppShell() {
  const location = useLocation()

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Link className="brand" to="/" aria-label="SpeakFlow home">
          <span className="brand-mark"><AudioLines size={21} /></span>
          <span className="brand-copy">
            <strong>SpeakFlow</strong>
            <small>Speech workspace</small>
          </span>
        </Link>

        <div className="sidebar-section-label">Workspace</div>
        <nav className="sidebar-nav" aria-label="Main navigation">
          {navigation.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
            >
              <Icon size={18} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-footer-icon"><Settings2 size={17} /></div>
          <div>
            <strong>Private by design</strong>
            <span>Your transcripts stay in your workspace.</span>
          </div>
        </div>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Workspace</span>
            <span className="breadcrumb-separator">/</span>
            <strong>{getSectionTitle(location.pathname)}</strong>
          </div>
          <div className="topbar-status"><span className="status-dot" /> Local workspace</div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
