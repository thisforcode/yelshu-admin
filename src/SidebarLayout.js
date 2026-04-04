import React, { useEffect, useState } from 'react';
import { Link as RouterLink, useLocation, Outlet } from 'react-router-dom';
import logo from './assets/logo.jpeg';
import HeaderBar from './HeaderBar';
import { useTenant } from './TenantContext';

const NAV_GROUPS = [
  {
    label: 'Main',
    items: [
      {
        to: '/dashboard',
        label: 'Dashboard',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <rect x="14" y="14" width="7" height="7" rx="1" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Events',
    items: [
      {
        to: '/events',
        label: 'All Events',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
          </svg>
        ),
      },
      {
        to: '/custom-event',
        label: 'Create Event',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="9" />
            <line x1="12" y1="8" x2="12" y2="16" />
            <line x1="8" y1="12" x2="16" y2="12" />
          </svg>
        ),
      },
      {
        to: '/form-builder',
        label: 'Form Builder',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
            <line x1="9" y1="12" x2="15" y2="12" />
            <line x1="9" y1="16" x2="13" y2="16" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'People',
    items: [
      {
        to: '/users',
        label: 'Users',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
          </svg>
        ),
      },
      {
        to: '/bulk-qr-generator',
        label: 'Bulk QR Codes',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <rect x="3" y="3" width="7" height="7" rx="1" />
            <rect x="14" y="3" width="7" height="7" rx="1" />
            <rect x="3" y="14" width="7" height="7" rx="1" />
            <path d="M14 14h3v3h-3zm3 0h3v3h-3zm0 3v3h-3" />
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Config',
    items: [
      {
        to: '/settings',
        label: 'Settings',
        icon: (
          <svg className="app-sidebar-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 00.33 1.82l.06.06a2 2 0 010 2.83 2 2 0 01-2.83 0l-.06-.06a1.65 1.65 0 00-1.82-.33 1.65 1.65 0 00-1 1.51V21a2 2 0 01-4 0v-.09A1.65 1.65 0 009 19.4a1.65 1.65 0 00-1.82.33l-.06.06a2 2 0 01-2.83-2.83l.06-.06A1.65 1.65 0 004.68 15a1.65 1.65 0 00-1.51-1H3a2 2 0 010-4h.09A1.65 1.65 0 004.6 9a1.65 1.65 0 00-.33-1.82l-.06-.06a2 2 0 012.83-2.83l.06.06A1.65 1.65 0 009 4.68a1.65 1.65 0 001-1.51V3a2 2 0 014 0v.09a1.65 1.65 0 001 1.51 1.65 1.65 0 001.82-.33l.06-.06a2 2 0 012.83 2.83l-.06.06A1.65 1.65 0 0019.4 9a1.65 1.65 0 001.51 1H21a2 2 0 010 4h-.09a1.65 1.65 0 00-1.51 1z" />
          </svg>
        ),
      },
    ],
  },
];

function SidebarContent({ logoSource, pathname }) {
  return (
    <div className="app-sidebar-panel">
      <div className="app-sidebar-brand">
        <div className="app-sidebar-logo">
          <img src={logoSource} alt="" className="h-full w-full object-cover" />
        </div>
        <div className="min-w-0">
          <p className="app-sidebar-title">Yelshu</p>
          <p className="app-sidebar-tagline">Admin Panel</p>
        </div>
      </div>

      <nav className="app-sidebar-nav" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="app-sidebar-group-label">{group.label}</p>
            <ul className="app-sidebar-list">
              {group.items.map((item) => {
                const active = pathname === item.to;
                return (
                  <li key={item.to}>
                    <RouterLink
                      to={item.to}
                      className={[
                        'group app-sidebar-link',
                        active ? 'app-sidebar-link--active' : 'app-sidebar-link--inactive',
                      ].join(' ')}
                    >
                      <span className="app-sidebar-icon-wrap">{item.icon}</span>
                      <span className="app-sidebar-link-label">{item.label}</span>
                    </RouterLink>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="app-sidebar-footer">
        <div className="app-sidebar-footer-card">
          <div className="app-sidebar-footer-avatar">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="h-3.5 w-3.5 shrink-0 text-white" aria-hidden>
              <path d="M20 21v-2a4 4 0 00-4-4H8a4 4 0 00-4 4v2" />
              <circle cx="12" cy="7" r="4" />
            </svg>
          </div>
          <div className="min-w-0 flex-1">
            <p className="app-sidebar-footer-name">Admin</p>
            <p className="app-sidebar-footer-meta">© {new Date().getFullYear()} Yelshu</p>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SidebarLayout({ onLogout }) {
  const location = useLocation();
  const { tenantLogoUrl } = useTenant();
  const [mobileOpen, setMobileOpen] = useState(false);
  const logoSource = tenantLogoUrl || logo;

  useEffect(() => { setMobileOpen(false); }, [location.pathname]);

  return (
    <div className="min-h-screen bg-slate-100">
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          <button
            type="button"
            className="app-sidebar-scrim block h-full w-full cursor-default border-0 p-0"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          />
          <aside className="app-sidebar-drawer">
            <SidebarContent logoSource={logoSource} pathname={location.pathname} />
          </aside>
        </div>
      )}

      <div className="flex min-h-screen">
        <aside className="app-sidebar-aside-desktop">
          <SidebarContent logoSource={logoSource} pathname={location.pathname} />
        </aside>

        <div className="flex min-h-screen min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-30 flex h-16 shrink-0 items-stretch border-b border-slate-200 bg-white/95 shadow-sm backdrop-blur supports-[backdrop-filter]:bg-white/80">
            <HeaderBar onLogout={onLogout} onToggleSidebar={() => setMobileOpen((v) => !v)} />
          </header>
          <main className="min-h-0 flex-1 p-4 sm:p-6 lg:p-8">
            <div className="mx-auto w-full max-w-[1600px]">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
