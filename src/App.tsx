import { useEffect } from 'react';
import {
  Wifi,
  WifiOff,
  CheckCircle2,
  AlertCircle,
  Info,
  X,
  KeyRound,
  ShieldAlert,
} from 'lucide-react';
import { VsmsProvider, useVsms } from './context/VsmsContext';
import { AuthScreen } from './components/AuthScreen';
import { CustomerPortal } from './portals/customer/CustomerPortal';
import { MechanicPortal } from './portals/mechanic/MechanicPortal';
import { AdminPortal } from './portals/admin/AdminPortal';
import { SuperAdminPortal } from './portals/superadmin/SuperAdminPortal';

function VsmsShell() {
  const {
    currentUser,
    isAuthenticated,
    offlineMode,
    setOfflineMode,
    switchDemoUser,
    logout,
    toast,
    dismissToast,
  } = useVsms();

  useEffect(() => {
    if (!toast) return;
    const t = window.setTimeout(() => dismissToast(), 4500);
    return () => window.clearTimeout(t);
  }, [toast, dismissToast]);

  const roleSwitchTargets = [
    { id: 'usr-rohan', label: 'Customer (Rohan)' },
    { id: 'usr-imran', label: 'Mechanic (Imran)' },
    { id: 'usr-suresh', label: 'Admin: Apex Moto Care' },
    { id: 'usr-rajesh', label: 'Admin: Metro Auto (Trial)' },
    { id: 'usr-super', label: 'Super Admin (Ananya)' },
  ];

  const renderPortal = () => {
    if (!isAuthenticated) return <AuthScreen />;
    switch (currentUser.role) {
      case 'customer':
        return <CustomerPortal />;
      case 'mechanic':
        return <MechanicPortal />;
      case 'admin':
        return <AdminPortal />;
      case 'super_admin':
        return <SuperAdminPortal />;
      default:
        return (
          <div className="min-h-screen flex items-center justify-center p-6 bg-light-surface">
            <div className="max-w-md w-full bg-white border border-light-outline-variant rounded-xl p-6 text-center flex flex-col items-center gap-3">
              <ShieldAlert className="w-8 h-8 text-light-error" />
              <h1 className="font-headline text-lg font-bold">Unauthorized Access (403)</h1>
              <p className="text-sm text-light-on-surface-variant">
                Your session does not have permission to access this portal.
              </p>
              <button
                type="button"
                onClick={logout}
                className="min-h-[40px] px-4 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold"
              >
                Return to Sign in
              </button>
            </div>
          </div>
        );
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Role & Network Preview Bar (excluded in A4 invoice print) */}
      <div className="bg-light-inverse-surface text-light-inverse-on-surface px-4 py-2 border-b border-black/20 flex items-center justify-between gap-3 overflow-x-auto no-print">
        <div className="flex items-center gap-2 shrink-0">
          <span className="text-[11px] font-bold uppercase tracking-wider text-light-inverse-primary whitespace-nowrap">
            Role Switcher
          </span>
          <div className="flex items-center gap-1.5">
            {roleSwitchTargets.map((target) => {
              const active = isAuthenticated && currentUser.id === target.id;
              return (
                <button
                  key={target.id}
                  type="button"
                  onClick={() => switchDemoUser(target.id)}
                  className={`px-2.5 py-1 rounded-md text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${active
                      ? 'bg-light-primary text-light-on-primary'
                      : 'bg-white/10 text-light-inverse-on-surface hover:bg-white/20'
                    }`}
                >
                  {target.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setOfflineMode(!offlineMode)}
            className={`px-2.5 py-1 rounded-md text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${offlineMode
                ? 'bg-light-error text-light-on-error'
                : 'bg-white/10 text-light-inverse-on-surface hover:bg-white/20'
              }`}
          >
            {offlineMode ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            <span>{offlineMode ? 'Offline mode ON' : 'Network online'}</span>
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={logout}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>Auth screen</span>
            </button>
          )}
        </div>
      </div>

      {/* Persistent Offline / Weak Network Banner (PRD Section 13.3) */}
      {offlineMode && (
        <div
          role="alert"
          className="bg-light-error text-light-on-error px-4 py-2.5 text-xs font-semibold flex items-center justify-between gap-3 no-print"
        >
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Workshop connection lost. Write actions will show a &ldquo;Not saved&rdquo; state until connectivity returns.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setOfflineMode(false)}
            className="px-2.5 py-1 rounded bg-white/20 hover:bg-white/30 text-xs font-bold whitespace-nowrap shrink-0"
          >
            Reconnect
          </button>
        </div>
      )}

      {/* Active Role Portal */}
      <div className="flex-1">{renderPortal()}</div>

      {/* Global Action Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-4 right-4 z-50 max-w-sm w-[calc(100%-2rem)] bg-light-inverse-surface text-light-inverse-on-surface rounded-xl shadow-lg px-4 py-3 flex items-start gap-3 border border-white/10 no-print"
        >
          {toast.type === 'success' && (
            <CheckCircle2 className="w-4 h-4 text-success-container shrink-0 mt-0.5" />
          )}
          {toast.type === 'error' && (
            <AlertCircle className="w-4 h-4 text-light-error-container shrink-0 mt-0.5" />
          )}
          {toast.type === 'info' && (
            <Info className="w-4 h-4 text-light-secondary-container shrink-0 mt-0.5" />
          )}
          <p className="text-xs font-medium flex-1 leading-relaxed">{toast.message}</p>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="p-0.5 rounded hover:bg-white/10 shrink-0"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <VsmsProvider>
      <VsmsShell />
    </VsmsProvider>
  );
}
