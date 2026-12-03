import { Bell, Check, X } from 'lucide-react';
import { useVsms } from '../context/VsmsContext';

export function NotificationsDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { currentUser, notifications, markNotificationsRead } = useVsms();
  if (!open) return null;

  const myNotifs = notifications.filter((n) => n.recipientUserId === currentUser.id);

  return (
    <div className="fixed inset-0 z-50 bg-black/40 flex justify-end">
      <div className="w-full max-w-md bg-light-surface-container-lowest h-full border-l border-light-outline-variant flex flex-col">
        <header className="px-5 py-4 border-b border-light-outline-variant flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-light-primary" />
            <h2 className="font-headline text-base font-semibold">Notifications</h2>
          </div>
          <div className="flex items-center gap-2">
            {myNotifs.some((n) => !n.read) && (
              <button
                type="button"
                onClick={markNotificationsRead}
                className="inline-flex items-center gap-1 text-xs font-semibold text-light-primary hover:underline px-2 py-1"
              >
                <Check className="w-3.5 h-3.5" /> Mark all read
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close notifications"
              className="w-9 h-9 rounded-lg border border-light-outline-variant flex items-center justify-center hover:bg-light-surface-container-low"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3">
          {myNotifs.length === 0 ? (
            <div className="text-center py-12 text-sm text-light-on-surface-variant">
              No notifications yet.
            </div>
          ) : (
            myNotifs.map((n) => (
              <div
                key={n.id}
                className={`p-3.5 rounded-xl border ${
                  n.read
                    ? 'bg-light-surface-container-lowest border-light-outline-variant'
                    : 'bg-light-surface-container-low border-light-primary/30'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-light-on-surface">{n.title}</p>
                  <span className="font-mono text-[10px] text-light-on-surface-variant uppercase">{n.channel}</span>
                </div>
                <p className="text-xs text-light-on-surface-variant mt-1">{n.body}</p>
                <p className="font-mono text-[11px] text-light-outline mt-2 tabular-nums">{n.createdAt}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
