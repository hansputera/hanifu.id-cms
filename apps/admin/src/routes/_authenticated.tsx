import { createFileRoute, Outlet } from '@tanstack/react-router'
import { FileText, LayoutDashboard, Image as ImageIcon, Users, Key, ChevronLeft, ChevronRight, Moon, Sun, LogIn } from 'lucide-react'
import { useState } from 'react'
import { Link, useMatchRoute } from '@tanstack/react-router'
import { useTheme } from '@/components/theme-provider'
import { cn } from '@/lib/utils'

const CF_ACCESS_LOGIN_URL = `https://hanifu.cloudflareaccess.com/cdn-cgi/access/login/881632c4d014bb4fc84dc0aab3151165ce4014c726dd0d6343d6bcaae2ae596d?redirect_url=${encodeURIComponent(window.location.origin)}`

export const Route: any = createFileRoute('/_authenticated')({
  beforeLoad: async () => {
    try {
      const res = await fetch('/api/v1/stats', {
        headers: { 'Content-Type': 'application/json' },
        redirect: 'manual',
      })
      if (res.status === 401 || res.type === 'opaqueredirect' || (res.status >= 300 && res.status < 400)) {
        throw new Error('unauthorized')
      }
    } catch {
      throw new Error('unauthorized')
    }
  },
  errorComponent: () => <LoginPrompt />,
  component: AuthenticatedLayout,
})

function LoginPrompt() {
  return (
    <div className="flex min-h-svh items-center justify-center bg-background">
      <div className="text-center space-y-6 max-w-sm">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-primary/10">
          <LogIn className="h-8 w-8 text-primary" />
        </div>
        <div>
          <h1 className="text-2xl font-bold">Authentication Required</h1>
          <p className="mt-2 text-muted-foreground">
            Sign in with your Cloudflare Access account to continue.
          </p>
        </div>
        <a
          href={CF_ACCESS_LOGIN_URL}
          className="inline-flex items-center gap-2 rounded-md bg-primary px-6 py-3 text-sm font-medium text-primary-foreground hover:bg-primary/90 transition-colors"
        >
          <LogIn className="h-4 w-4" />
          Sign in with Cloudflare Access
        </a>
      </div>
    </div>
  )
}

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/content', label: 'Content', icon: FileText },
  { to: '/content-types', label: 'Content Types', icon: FileText },
  { to: '/media', label: 'Media', icon: ImageIcon },
  { to: '/settings/users', label: 'Users', icon: Users },
  { to: '/settings/api-keys', label: 'API Keys', icon: Key },
]

function AuthenticatedLayout() {
  const [collapsed, setCollapsed] = useState(false)
  const { theme, setTheme } = useTheme()
  const matchRoute = useMatchRoute()

  return (
    <div className="flex h-screen">
      {/* Sidebar */}
      <aside
        className={cn(
          'flex flex-col border-r border-border bg-sidebar transition-all duration-200',
          collapsed ? 'w-16' : 'w-60'
        )}
      >
        {/* Logo */}
        <div className="flex h-14 items-center border-b border-border px-4">
          {!collapsed && (
            <span className="text-lg font-bold">Hanifu CMS</span>
          )}
        </div>

        {/* Navigation */}
        <nav className="flex-1 space-y-1 p-2">
          {navItems.map((item) => {
            const isActive = matchRoute({ to: item.to, fuzzy: item.to !== '/' })
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-accent text-sidebar-accent-foreground'
                    : 'text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
                )}
              >
                <item.icon className="h-4 w-4 shrink-0" />
                {!collapsed && <span>{item.label}</span>}
              </Link>
            )
          })}
        </nav>

        {/* Footer */}
        <div className="border-t border-border p-2 space-y-1">
          <button
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {!collapsed && <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>}
          </button>
          <button
            onClick={() => setCollapsed(!collapsed)}
            className="flex w-full items-center gap-3 rounded-md px-3 py-2 text-sm font-medium text-sidebar-foreground hover:bg-sidebar-accent"
          >
            {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            {!collapsed && <span>Collapse</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="p-6">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
