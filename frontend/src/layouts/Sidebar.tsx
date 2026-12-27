import { NavLink } from 'react-router'

import { useCurrentUser } from '../features/auth/useAuth'
import { visibleNavigation } from './navigation'

interface SidebarProps {
  open: boolean
  onNavigate: () => void
}

function LeafIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      width="26"
      height="26"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-emerald-600"
      aria-hidden="true"
    >
      <path d="M12 21v-8" />
      <path d="M12 13c0-4.5-3-7.5-7.5-8 0 4.5 3 8 7.5 8z" />
      <path d="M12 15c0-3.5 2.5-6 6.5-6.5 0 3.5-2.5 6.5-6.5 6.5z" />
    </svg>
  )
}

function linkClass({ isActive }: { isActive: boolean }): string {
  const base =
    'block rounded-md px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-emerald-500'
  return isActive
    ? `${base} bg-emerald-100 text-emerald-900`
    : `${base} text-emerald-800 hover:bg-emerald-50`
}

export function Sidebar({ open, onNavigate }: SidebarProps) {
  const user = useCurrentUser()
  const groups = visibleNavigation(user)

  return (
    <aside
      id="app-sidebar"
      className={`${open ? 'flex' : 'hidden'} fixed inset-y-0 left-0 z-30 w-64 flex-col border-r border-emerald-100 bg-white md:sticky md:top-0 md:flex md:h-screen`}
    >
      <div className="flex h-16 shrink-0 items-center gap-2 border-b border-emerald-100 px-5">
        <LeafIcon />
        <span className="text-xl font-semibold tracking-wide text-emerald-800">EMERGER</span>
      </div>

      <nav aria-label="Navegación principal" className="flex-1 overflow-y-auto px-3 py-4">
        {groups.map((group) => (
          <div key={group.id} className="mb-5">
            {group.title && (
              <p className="mb-1 px-3 text-xs font-semibold uppercase tracking-wide text-emerald-600">
                {group.title}
              </p>
            )}
            <ul className="flex flex-col gap-0.5">
              {group.items.map((item) => (
                <li key={item.label}>
                  {item.to ? (
                    <NavLink
                      to={item.to}
                      end={item.to === '/'}
                      onClick={onNavigate}
                      className={linkClass}
                    >
                      {item.label}
                    </NavLink>
                  ) : (
                    <span
                      aria-disabled="true"
                      className="flex items-center justify-between rounded-md px-3 py-2 text-sm text-emerald-900/50"
                    >
                      {item.label}
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs text-emerald-700">
                        Próximamente
                      </span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    </aside>
  )
}
