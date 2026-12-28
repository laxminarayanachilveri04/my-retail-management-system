import { useState } from 'react';
import { BookOpen, CalendarRange, TrendingUp, ShieldCheck } from 'lucide-react';
import { useLedger } from '../context/LedgerContext';

const HERO_IMAGE = '/src/assets/images/shop_counter_editorial_1798452621400.jpg';

export function Login() {
  const { signInWithGoogle } = useLedger();
  const [signingIn, setSigningIn] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    try {
      await signInWithGoogle();
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-canvas flex flex-col lg:flex-row">
      {/* Left editorial photo panel */}
      <div className="relative lg:w-[46%] xl:w-[50%] min-h-[260px] lg:min-h-screen overflow-hidden bg-slate-900 shrink-0">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE}
            alt="Organized timber retail shop counter in morning sunlight"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-800 via-teal-950 to-slate-900" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/35 to-slate-950/20" />
        <div className="relative z-10 h-full flex flex-col justify-between p-8 lg:p-12 text-white">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-6 h-6 text-teal-300" />
            <span className="font-display text-xl font-bold tracking-tight">ShopLedger</span>
          </div>

          <div className="max-w-md pt-12 lg:pt-0">
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight leading-tight mb-4 [text-wrap:balance]">
              Replace daily notebooks with a calm, accurate shop ledger.
            </h1>
            <p className="text-sm lg:text-base text-slate-200 leading-relaxed">
              Track cash, UPI, and credit sales, separate stock purchases from operating expenses, and compare festival seasons across years.
            </p>
          </div>
        </div>
      </div>

      {/* Right sign-in panel */}
      <div className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-16">
        <div className="w-full max-w-md">
          <div className="mb-8">
            <p className="text-sm font-medium text-brand mb-2">Owner Access</p>
            <h2 className="text-2xl sm:text-3xl font-bold text-ink tracking-tight mb-2">
              Sign in to ShopLedger
            </h2>
            <p className="text-sm text-muted leading-relaxed">
              Use your Google account to open your shop records securely from mobile or laptop. Only you can view or edit your data.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSignIn}
            disabled={signingIn}
            className="w-full flex items-center justify-center gap-3 px-5 py-3.5 rounded-xl bg-brand text-white text-base font-semibold hover:bg-brand-hover transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="currentColor"
                d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
              />
            </svg>
            <span>{signingIn ? 'Signing in...' : 'Sign in with Google'}</span>
          </button>

          <div className="mt-10 pt-8 border-t border-line space-y-5">
            <div className="flex items-start gap-3.5">
              <ShieldCheck className="w-5 h-5 text-brand shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-ink">Accurate ₹ calculations</p>
                <p className="text-xs text-muted mt-0.5">
                  Amounts are saved in integer paise so daily totals, operating surplus, and cash movement never drift.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <CalendarRange className="w-5 h-5 text-brand shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-ink">Festivals &amp; missing-day clarity</p>
                <p className="text-xs text-muted mt-0.5">
                  Mark shop holidays cleanly, link dates to Sankranti or Diwali, and spot unrecorded days at a glance.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3.5">
              <TrendingUp className="w-5 h-5 text-brand shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-ink">Built for daily backups</p>
                <p className="text-xs text-muted mt-0.5">
                  Export complete CSV reports or full JSON backups anytime from Settings.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
