import React, { useState } from 'react';
import { ShieldCheck, ArrowRight, KeyRound, UserCheck, Wrench, Building2, Shield } from 'lucide-react';
import { useVsms } from '../context/VsmsContext';

export function AuthScreen() {
  const { users, garages, login, registerCustomer, verifyCustomerOtp, switchDemoUser } = useVsms();

  const [mode, setMode] = useState<'login' | 'register' | 'otp' | 'forgot'>('login');
  const [identifier, setIdentifier] = useState('suresh@apexmotocare.in');
  const [password, setPassword] = useState('Password123');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const [regName, setRegName] = useState('');
  const [regMobile, setRegMobile] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPass, setRegPass] = useState('');

  const [pendingUserId, setPendingUserId] = useState('');
  const [otpInput, setOtpInput] = useState('');
  const [demoOtpHint, setDemoOtpHint] = useState('');

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = login(identifier, password);
    if (!res.ok) setError(res.message);
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = registerCustomer({
      name: regName,
      mobile: regMobile,
      email: regEmail,
      password: regPass,
    });
    if (!res.ok) {
      setError(res.message);
    } else if (res.id) {
      setPendingUserId(res.id);
      setDemoOtpHint(res.otpCode || '482910');
      setMode('otp');
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = verifyCustomerOtp(pendingUserId, otpInput);
    if (!res.ok) setError(res.message);
  };

  const handleForgot = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('If an account matches that email/mobile, a single-use 30-minute reset link has been sent.');
  };

  return (
    <div className="min-h-screen bg-light-surface flex flex-col justify-center py-10 px-4 sm:px-6">
      <div className="max-w-5xl w-full mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left 6 cols: Auth Form */}
        <section className="lg:col-span-6 bg-light-surface-container-lowest border border-light-outline-variant rounded-xl p-6 sm:p-8 flex flex-col gap-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary flex items-center justify-center font-headline text-lg font-bold">
              V
            </div>
            <div>
              <h1 className="font-headline text-xl font-bold text-light-on-surface">VSMS Platform</h1>
              <p className="text-xs text-light-on-surface-variant">
                Multi-Garage Vehicle Service Management System
              </p>
            </div>
          </div>

          <div className="flex gap-1 p-1 bg-light-surface-container-low rounded-lg">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'login' ? 'bg-white text-light-primary shadow-xs' : 'text-light-on-surface-variant'
              }`}
            >
              Sign in
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('register');
                setError('');
              }}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-colors ${
                mode === 'register' || mode === 'otp'
                  ? 'bg-white text-light-primary shadow-xs'
                  : 'text-light-on-surface-variant'
              }`}
            >
              Customer sign up
            </button>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-light-error-container text-light-on-error-container text-sm font-medium">
              {error}
            </div>
          )}
          {info && (
            <div className="p-3 rounded-lg bg-light-secondary-container text-light-on-secondary-container text-sm font-medium">
              {info}
            </div>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-light-on-surface">Email or mobile number</span>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="name@garage.in or +91 98220 11234"
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-light-on-surface">Password</span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm focus:border-light-primary focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                    setInfo('');
                  }}
                  className="text-xs font-semibold text-light-primary hover:underline"
                >
                  Forgot password?
                </button>
                <span className="text-[11px] text-light-on-surface-variant">30-min inactivity timeout</span>
              </div>

              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container inline-flex items-center justify-center gap-2"
              >
                <span>Sign in to workspace</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Full name</span>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Aarav Joshi"
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Mobile number</span>
                <input
                  type="text"
                  value={regMobile}
                  onChange={(e) => setRegMobile(e.target.value)}
                  placeholder="+91 98220 55443"
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm font-mono"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Email address</span>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="aarav@example.in"
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm"
                />
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Password (min 8 chars, 1 letter & 1 number)</span>
                <input
                  type="password"
                  value={regPass}
                  onChange={(e) => setRegPass(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm"
                />
              </label>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold hover:bg-light-primary-container"
              >
                Create customer account & send OTP
              </button>
            </form>
          )}

          {mode === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="flex flex-col gap-4">
              <div className="p-3 rounded-lg bg-light-surface-container-low text-xs text-light-on-surface">
                Enter the 6-digit verification OTP sent to <strong>{regMobile}</strong>. (Preview OTP:{' '}
                <span className="font-mono font-bold text-light-primary">{demoOtpHint}</span>)
              </div>
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Verification OTP (valid 10 min)</span>
                <input
                  type="text"
                  value={otpInput}
                  onChange={(e) => setOtpInput(e.target.value)}
                  placeholder="482910"
                  maxLength={6}
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant font-mono text-base tracking-widest"
                />
              </label>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold"
              >
                Verify & enter Customer Portal
              </button>
            </form>
          )}

          {mode === 'forgot' && (
            <form onSubmit={handleForgot} className="flex flex-col gap-4">
              <label className="flex flex-col gap-1">
                <span className="text-xs font-semibold">Registered email or mobile</span>
                <input
                  type="text"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  className="min-h-[44px] px-3.5 rounded-lg border border-light-outline-variant text-sm"
                />
              </label>
              <button
                type="submit"
                className="min-h-[44px] px-5 py-2.5 rounded-lg bg-light-primary text-light-on-primary text-sm font-semibold inline-flex items-center justify-center gap-2"
              >
                <KeyRound className="w-4 h-4" /> Send single-use reset link
              </button>
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-xs font-semibold text-light-on-surface-variant hover:underline"
              >
                Back to sign in
              </button>
            </form>
          )}
        </section>

        {/* Right 6 cols: Instant Role & Tenant Access */}
        <section className="lg:col-span-6 flex flex-col gap-4">
          <div className="flex flex-col gap-1">
            <h2 className="font-headline text-lg font-bold text-light-on-surface">
              Role-Based Portals & Multi-Tenant Preview
            </h2>
            <p className="text-sm text-light-on-surface-variant">
              Launch directly into any PRD persona to test tenant isolation, booking capacity, live job tracking, and GST invoicing.
            </p>
          </div>

          <div className="flex flex-col gap-3">
            {users
              .filter((u) => u.status === 'Active')
              .slice(0, 6)
              .map((u) => {
                const g = u.garageId ? garages.find((x) => x.id === u.garageId) : null;
                const RoleIcon =
                  u.role === 'customer'
                    ? UserCheck
                    : u.role === 'mechanic'
                    ? Wrench
                    : u.role === 'admin'
                    ? Building2
                    : Shield;
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => switchDemoUser(u.id)}
                    className="text-left p-4 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant hover:border-light-primary transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-lg bg-light-surface-container-low text-light-primary flex items-center justify-center shrink-0">
                        <RoleIcon className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-light-on-surface truncate">
                          {u.name} · <span className="capitalize text-light-primary">{u.role.replace('_', ' ')}</span>
                        </p>
                        <p className="font-mono text-xs text-light-on-surface-variant truncate">
                          {g ? `${g.name} (${g.subscriptionStatus})` : 'Platform-wide access'} · {u.email}
                        </p>
                      </div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-light-primary shrink-0" />
                  </button>
                );
              })}
          </div>

          <div className="p-4 rounded-xl bg-light-surface-container-low border border-light-outline-variant flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-light-secondary shrink-0 mt-0.5" />
            <p className="text-xs text-light-on-surface-variant leading-relaxed">
              Every API call and data repository enforces strict <span className="font-mono text-light-on-surface">garageId</span> tenant boundaries and Section 15 RBAC permissions.
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
