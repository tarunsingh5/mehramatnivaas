import { AlertCircle, CalendarDays, CreditCard, ExternalLink, Send } from 'lucide-react';
import type { DateRange, DiscountTier } from '../types/booking';

interface BookingSummaryFormProps {
  dateRange: DateRange;
  numberOfNights: number;
  totalPrice: number;
  marketPrice: number;
  appliedDiscount: DiscountTier | null;
  guestName: string;
  setGuestName: (v: string) => void;
  guestPhone: string;
  setGuestPhone: (v: string) => void;
  guestEmail: string;
  setGuestEmail: (v: string) => void;
  verifiedUserEmail: string | null;
  onGuestSignOut: () => void;
  showOpenInBrowserLink: boolean;
  formError: string;
  isSubmittingZelle: boolean;
  isRedirectingStripe: boolean;
  stripeReady: boolean;
  firebaseReady: boolean;
  onRequestBooking: () => void;
  onPayWithCard: (cardTotal: number) => void;
}

export function BookingSummaryForm({
  dateRange,
  numberOfNights,
  totalPrice,
  marketPrice,
  appliedDiscount,
  guestName,
  setGuestName,
  guestPhone,
  setGuestPhone,
  guestEmail,
  setGuestEmail,
  verifiedUserEmail,
  onGuestSignOut,
  showOpenInBrowserLink,
  formError,
  isSubmittingZelle,
  isRedirectingStripe,
  stripeReady,
  firebaseReady,
  onRequestBooking,
  onPayWithCard,
}: BookingSummaryFormProps) {
  const [startDate, endDate] = dateRange;
  const savings = Math.max(0, marketPrice - totalPrice);
  const cardFee = Math.round(totalPrice * 0.05);
  const cardTotal = totalPrice + cardFee;
  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '';

  if (!startDate || !endDate) {
    return (
      <div className="bg-slate-50 rounded-2xl p-8 flex flex-col items-center justify-center text-center border border-slate-200 min-h-[20rem]">
        <CalendarDays className="w-10 h-10 text-sky-500 mb-3" aria-hidden="true" />
        <h3 className="text-xl font-semibold text-slate-800">Your Booking Details</h3>
        <p className="text-slate-500 text-sm mt-2 max-w-xs">
          Select check-in and check-out dates on the calendar to view pricing, discounts, and request your stay.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-slate-50 rounded-2xl p-6 flex flex-col justify-center border border-slate-200 shadow-sm space-y-4">
      <h3 className="text-2xl font-bold text-slate-800">Your Booking Details</h3>

      <div className="grid grid-cols-3 gap-3 bg-white p-3.5 rounded-xl border border-slate-200 text-sm">
        <div>
          <p className="text-xs font-medium text-slate-500">Check-in</p>
          <p className="font-semibold text-slate-800 tabular-nums">{startDate.toLocaleDateString()}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">Check-out</p>
          <p className="font-semibold text-slate-800 tabular-nums">{endDate.toLocaleDateString()}</p>
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500">Nights</p>
          <p className="font-semibold text-slate-800 tabular-nums">{numberOfNights}</p>
        </div>
      </div>

      {appliedDiscount && (
        <div className="text-emerald-700 text-sm font-semibold bg-emerald-50 p-3 rounded-xl border border-emerald-200">
          {appliedDiscount.percentage}% discount applied for staying {appliedDiscount.nights}+ nights!
        </div>
      )}

      <div className="bg-white p-4 rounded-xl border border-slate-200 space-y-1.5 text-sm">
        <div className="flex justify-between text-slate-600">
          <span>Zelle / Base Total</span>
          <span className="font-semibold text-slate-900 tabular-nums">${totalPrice.toLocaleString()}</span>
        </div>
        <div className="flex justify-between text-slate-600">
          <span>Card Processing Fee (5%)</span>
          <span className="tabular-nums">+ ${cardFee.toLocaleString()}</span>
        </div>
        <div className="flex justify-between font-bold text-slate-900 text-base border-t border-slate-200 pt-2 mt-1">
          <span>Total with Card</span>
          <span className="text-emerald-600 tabular-nums">${cardTotal.toLocaleString()}</span>
        </div>
        {savings > 0 && (
          <p className="mt-2 text-xs text-center bg-amber-50 text-amber-800 py-1.5 px-2.5 rounded-lg border border-amber-200">
            Estimated savings of <strong className="tabular-nums">${savings.toLocaleString()}</strong> vs. comparable Tahoe rentals.
          </p>
        )}
      </div>

      {verifiedUserEmail && (
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs bg-sky-50 border border-sky-200 text-sky-900 px-3 py-2 rounded-lg">
          <span>
            Signed in with Google as <strong className="font-semibold">{verifiedUserEmail}</strong>
          </span>
          <button type="button" onClick={onGuestSignOut} className="text-sky-700 font-semibold hover:underline">
            Switch account
          </button>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <label htmlFor="guestName" className="block text-sm font-semibold text-slate-700">
            Full Name
          </label>
          <input
            type="text"
            id="guestName"
            maxLength={120}
            autoComplete="name"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            className="w-full p-2.5 bg-white border border-slate-300 rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            placeholder="Enter your full name"
          />
        </div>
        <div>
          <label htmlFor="guestPhone" className="block text-sm font-semibold text-slate-700">
            Phone Number
          </label>
          <input
            type="tel"
            id="guestPhone"
            maxLength={40}
            autoComplete="tel"
            value={guestPhone}
            onChange={(e) => setGuestPhone(e.target.value)}
            className="w-full p-2.5 bg-white border border-slate-300 rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
            placeholder="e.g., 555-123-4567"
          />
        </div>
        <div>
          <label htmlFor="guestEmail" className="block text-sm font-semibold text-slate-700">
            Email Address
          </label>
          <input
            type="email"
            id="guestEmail"
            maxLength={200}
            autoComplete="email"
            readOnly={Boolean(verifiedUserEmail)}
            value={verifiedUserEmail || guestEmail}
            onChange={(e) => setGuestEmail(e.target.value)}
            className={`w-full p-2.5 border border-slate-300 rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500 ${
              verifiedUserEmail ? 'bg-slate-100 text-slate-600 cursor-not-allowed' : 'bg-white'
            }`}
            placeholder="you@example.com"
          />
        </div>
      </div>

      {formError && (
        <div
          role="alert"
          className="flex flex-col gap-1.5 text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-3 text-sm"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{formError}</span>
          </div>
          {showOpenInBrowserLink && standaloneUrl && (
            <a
              href={standaloneUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-sky-700 hover:underline pl-6"
            >
              <span>Open in Browser to Sign In</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          )}
        </div>
      )}

      {!firebaseReady && (
        <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          Booking submission is disabled while the live calendar connection is unavailable.
        </p>
      )}

      <div className="flex flex-col sm:flex-row gap-3 pt-1">
        <button
          type="button"
          onClick={onRequestBooking}
          disabled={!firebaseReady || isSubmittingZelle || isRedirectingStripe}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-slate-800 text-white font-semibold py-3 px-4 rounded-xl hover:bg-slate-900 transition btn-shadow disabled:bg-slate-400 disabled:cursor-not-allowed text-sm sm:text-base"
        >
          <Send className="w-4 h-4" aria-hidden="true" />
          <span>{isSubmittingZelle ? 'Submitting…' : `Book with Zelle ($${totalPrice.toLocaleString()})`}</span>
        </button>
        <button
          type="button"
          onClick={() => onPayWithCard(cardTotal)}
          disabled={!firebaseReady || !stripeReady || isRedirectingStripe || isSubmittingZelle}
          className="flex-1 inline-flex items-center justify-center gap-2 bg-sky-600 text-white font-semibold py-3 px-4 rounded-xl hover:bg-sky-700 transition btn-shadow disabled:bg-slate-400 disabled:cursor-not-allowed text-sm sm:text-base"
        >
          <CreditCard className="w-4 h-4" aria-hidden="true" />
          <span>{isRedirectingStripe ? 'Redirecting…' : `Pay with Card ($${cardTotal.toLocaleString()})`}</span>
        </button>
      </div>

      {!verifiedUserEmail && (
        <p className="text-[11px] text-center text-slate-500">
          You&apos;ll be prompted for a quick 1-click Google Sign-In to submit your request and view Zelle details.
        </p>
      )}
    </div>
  );
}
