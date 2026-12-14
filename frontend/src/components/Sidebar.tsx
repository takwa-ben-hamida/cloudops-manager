'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import AdminOnly from './AdminOnly';

const menuItems = [
  { label: 'Dashboard', href: '/dashboard', icon: '📊' },
  { label: 'Projects', href: '/projects', icon: '📁' },
  { label: 'Environments', href: '/environments', icon: '🌐' },
  { label: 'Teams', href: '/teams', icon: '👥' },
  { label: 'Applications', href: '/applications', icon: '🖥️' },
  { label: 'Monitoring', href: '/monitoring', icon: '📈' },
  { label: 'Incidents', href: '/incidents', icon: '🚨' },
  { label: 'Servers', href: '/servers', icon: '🗄️' },
  { label: 'Alerts', href: '/alerts', icon: '🔔' },
];

// Menu réservé à l'ADMIN
const adminItems = [{ label: 'Users', href: '/users', icon: '🛡️' }];

export default function Sidebar() {
  const pathname = usePathname();

  return (
  <aside className="fixed inset-y-0 left-0 z-50 flex h-screen w-64 flex-col overflow-y-auto bg-slate-950 px-5 py-7 text-white">      <div className="mb-10">
        <h1 className="text-2xl font-bold tracking-wide">
          CloudOps
        </h1>
        <p className="mt-1 text-xs text-slate-400">
          Manager Platform
        </p>
      </div>

      <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-500">
        Menu principal
      </p>

      <nav className="flex flex-col gap-2">
        {menuItems.map((item) => {
          const isActive = pathname === item.href;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
                isActive
                  ? 'bg-blue-600 text-white shadow-lg'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <span>{item.icon}</span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <AdminOnly>
        <p className="mb-4 mt-8 text-xs font-semibold uppercase tracking-widest text-slate-500">
          Administration
        </p>

        <nav className="flex flex-col gap-2">
          {adminItems.map((item) => {
            const isActive = pathname === item.href;

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition ${
                  isActive
                    ? 'bg-red-600 text-white shadow-lg'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <span>{item.icon}</span>
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </AdminOnly>

      <div className="mt-auto border-t border-slate-800 pt-5">
        <p className="text-xs text-slate-500">
          CloudOps Manager
        </p>
        <p className="mt-1 text-xs text-slate-400">
          Infrastructure Management
        </p>
      </div>
    </aside>
  );
}
