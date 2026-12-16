import { NavLink } from 'react-router-dom';
import { NAV_ITEMS } from '../../lib/nav';
import { cn } from '@smartcart/ui';

/** Bottom navigation for viewports below lg (touch-first). */
export function BottomNav() {
  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden">
      <div className="mx-auto flex max-w-lg items-stretch justify-around">
        {NAV_ITEMS.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.to === '/'}
            className={({ isActive }) =>
              cn(
                'flex min-h-[3.5rem] flex-1 flex-col items-center justify-center gap-1 py-2 text-[11px] font-medium transition-colors duration-fast',
                isActive ? 'text-primary' : 'text-muted',
              )
            }
          >
            {({ isActive }) => (
              <>
                <item.icon
                  className="h-5 w-5"
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                {item.label}
              </>
            )}
          </NavLink>
        ))}
      </div>
    </nav>
  );
}
