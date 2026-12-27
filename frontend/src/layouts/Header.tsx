import { useNavigate } from 'react-router'

import { roleLabel } from '../features/auth/roles'
import { logout } from '../features/auth/session'
import { useCurrentUser } from '../features/auth/useAuth'

interface HeaderProps {
  menuOpen: boolean
  onToggleMenu: () => void
}

export function Header({ menuOpen, onToggleMenu }: HeaderProps) {
  const user = useCurrentUser()
  const navigate = useNavigate()

  async function handleLogout() {
    await logout()
    navigate('/login', { replace: true })
  }

  return (
    <header className="sticky top-0 z-10 flex h-16 items-center justify-between gap-3 border-b border-emerald-100 bg-white px-4 sm:px-6">
      <button
        type="button"
        onClick={onToggleMenu}
        aria-label={menuOpen ? 'Cerrar menú' : 'Abrir menú'}
        aria-expanded={menuOpen}
        aria-controls="app-sidebar"
        className="rounded-md p-2 text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-500 md:hidden"
      >
        <svg
          viewBox="0 0 24 24"
          width="24"
          height="24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
        </svg>
      </button>

      <div className="ml-auto flex items-center gap-4">
        {user && (
          <div className="text-right leading-tight">
            <p className="text-sm font-medium text-emerald-950">{user.full_name}</p>
            <p className="text-xs text-emerald-700">{roleLabel(user.role)}</p>
          </div>
        )}
        <button
          type="button"
          onClick={() => void handleLogout()}
          className="rounded-md border border-emerald-600 px-3 py-1.5 text-sm text-emerald-800 hover:bg-emerald-50 focus-visible:outline-2 focus-visible:outline-emerald-500"
        >
          Cerrar sesión
        </button>
      </div>
    </header>
  )
}
