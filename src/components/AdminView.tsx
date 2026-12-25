import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Snowflake,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type {
  AiPriceSuggestions,
  Booking,
  ContactInfo,
  DateRange,
  DiscountTier,
  Holiday,
  MarketRates,
  Prices,
} from '../types/booking';
import {
  buildConfirmationEmailDraft,
  buildGmailComposeUrl,
  buildMailtoUrl,
  type ConfirmationEmailDraft,
} from '../lib/email';
import { GEMINI_MODEL_LABEL } from '../lib/gemini';
import { isRangeAvailable } from '../lib/pricing';
import { BookingCalendar } from './BookingCalendar';
import { BookingItem } from './BookingItem';
import {
  ContactInfoWidget,
  DiscountTiersWidget,
  MarketRateWidget,
  MonthlyRevenueWidget,
  OccupancyRateWidget,
  PricingEditorWidget,
  UpcomingBookingsWidget,
} from './AdminWidgets';

interface AdminViewProps {
  isAdminLoggedIn: boolean;
  onAdminLogin: (email: string, password: string) => Promise<void>;
  onGoogleAdminLogin: () => Promise<void>;
  onAdminLogout: () => Promise<void>;
  onSyncAvailability: () => Promise<void>;
  loginError: string;
  showOpenInBrowserLink: boolean;
  onBackToMain: () => void;
  allBookings: Booking[];
  filteredBookings: Booking[];
  bookedDates: Pick<Booking, 'startDate' | 'endDate'>[];
  bookingSearchTerm: string;
  setBookingSearchTerm: (v: string) => void;
  bookingDateFilter: { start: string; end: string };
  setBookingDateFilter: (v: { start: string; end: string }) => void;
  onConfirmBooking: (id: string) => Promise<boolean>;
  onDeleteBooking: (id: string) => Promise<void>;
  onUpdateBookingPrice: (id: string, price: number) => Promise<void>;
  onAddEntry: (range: DateRange, entry: { type: 'blocked' | 'paid' | 'maintenance'; notes: string; amount: string }) => Promise<void>;
  onExportCsv: () => void;
  prices: Prices;
  onSavePrices: (next: Prices) => Promise<void>;
  discountRules: DiscountTier[];
  onSaveDiscounts: (next: DiscountTier[]) => Promise<void>;
  marketRates: MarketRates;
  onSaveMarketRates: (next: MarketRates) => Promise<void>;
  contactInfo: ContactInfo;
  onSaveContactInfo: (next: ContactInfo) => Promise<void>;
  holidays: Holiday[];
  onDeleteHoliday: (id: string) => Promise<void>;
  yearlyStats: { revenue: number; count: number };
  averageStayLength: string;
  averageBookingValue: string;
  upcomingBookings: Booking[];
  occupancyRate: { currentMonth: number; nextMonth: number; currentMonthName: string; nextMonthName: string };
  monthlyRevenue: [string, number][];
  geminiApiKey: string;
  stripeKey: string;
  onSaveGeminiKey: (key: string) => Promise<void>;
  onSaveStripeKey: (key: string) => Promise<void>;
  aiSuggestions: AiPriceSuggestions;
  isSuggestingPrices: boolean;
  aiError: string | null;
  onSuggestPrices: (type: 'pricing' | 'comparables') => Promise<void>;
  firebaseNotice: string | null;
  adminStatusMessage: string | null;
}

export function AdminView({
  isAdminLoggedIn,
  onAdminLogin,
  onGoogleAdminLogin,
  onAdminLogout,
  onSyncAvailability,
  loginError,
  showOpenInBrowserLink,
  onBackToMain,
  filteredBookings,
  bookedDates,
  bookingSearchTerm,
  setBookingSearchTerm,
  bookingDateFilter,
  setBookingDateFilter,
  onConfirmBooking,
  onDeleteBooking,
  onUpdateBookingPrice,
  onAddEntry,
  onExportCsv,
  prices,
  onSavePrices,
  discountRules,
  onSaveDiscounts,
  marketRates,
  onSaveMarketRates,
  contactInfo,
  onSaveContactInfo,
  holidays,
  onDeleteHoliday,
  yearlyStats,
  averageStayLength,
  averageBookingValue,
  upcomingBookings,
  occupancyRate,
  monthlyRevenue,
  geminiApiKey,
  stripeKey,
  onSaveGeminiKey,
  onSaveStripeKey,
  aiSuggestions,
  isSuggestingPrices,
  aiError,
  onSuggestPrices,
  firebaseNotice,
  adminStatusMessage,
}: AdminViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submittingLogin, setSubmittingLogin] = useState(false);
  const [submittingGoogle, setSubmittingGoogle] = useState(false);
  const [syncing, setSyncing] = useState(false);

  const [adminDateRange, setAdminDateRange] = useState<DateRange>([null, null]);
  const [adminEntry, setAdminEntry] = useState<{ type: 'blocked' | 'paid' | 'maintenance'; notes: string; amount: string }>({
    type: 'blocked',
    notes: '',
    amount: '',
  });
  const [entryError, setEntryError] = useState<string | null>(null);

  const [showGeminiInput, setShowGeminiInput] = useState(!geminiApiKey);
  const [showStripeInput, setShowStripeInput] = useState(!stripeKey);
  const [geminiDraft, setGeminiDraft] = useState(geminiApiKey);
  const [stripeDraft, setStripeDraft] = useState(stripeKey);
  const [emailDraft, setEmailDraft] = useState<ConfirmationEmailDraft | null>(null);
  const [copiedField, setCopiedField] = useState<'email' | 'body' | null>(null);

  useEffect(() => {
    setGeminiDraft(geminiApiKey);
    if (geminiApiKey) setShowGeminiInput(false);
  }, [geminiApiKey]);

  useEffect(() => {
    setStripeDraft(stripeKey);
    if (stripeKey) setShowStripeInput(false);
  }, [stripeKey]);

  const handleConfirmAndOpenEmail = async (booking: Booking) => {
    const ok = await onConfirmBooking(booking.id);
    if (!ok) return;
    setCopiedField(null);
    setEmailDraft(buildConfirmationEmailDraft(booking, contactInfo, true));
  };

  const handleOpenEmailDraft = (booking: Booking) => {
    setCopiedField(null);
    setEmailDraft(buildConfirmationEmailDraft(booking, contactInfo, false));
  };

  const handleCopyEmailText = async () => {
    if (!emailDraft) return;
    const text = `Subject: ${emailDraft.subject}\n\n${emailDraft.body}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField('body');
      window.setTimeout(() => setCopiedField((curr) => (curr === 'body' ? null : curr)), 2000);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingLogin(true);
    try {
      await onAdminLogin(email, password);
      setEmail('');
      setPassword('');
    } finally {
      setSubmittingLogin(false);
    }
  };

  const handleGoogleClick = async () => {
    setSubmittingGoogle(true);
    try {
      await onGoogleAdminLogin();
    } finally {
      setSubmittingGoogle(false);
    }
  };

  const handleSyncClick = async () => {
    setSyncing(true);
    try {
      await onSyncAvailability();
    } finally {
      setSyncing(false);
    }
  };

  const handleAddEntryClick = async () => {
    const [s, e] = adminDateRange;
    if (!s || !e) return;
    if (!isRangeAvailable(s, e, bookedDates)) {
      setEntryError('Selected dates overlap an existing booking or block.');
      return;
    }
    setEntryError(null);
    await onAddEntry(adminDateRange, adminEntry);
    setAdminDateRange([null, null]);
    setAdminEntry({ type: 'blocked', notes: '', amount: '' });
  };

  const standaloneUrl = typeof window !== 'undefined' ? window.location.href : '';

  return (
    <div className="w-full max-w-7xl mx-auto bg-white rounded-2xl shadow-xl p-6 sm:p-10 border border-slate-200">
      <header className="flex flex-wrap items-center justify-between gap-3 pb-6 mb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">Admin Panel</h1>
          <p className="text-xs text-slate-500 mt-0.5">Mehramat Nivaas · Property &amp; Booking Management</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdminLoggedIn && (
            <button
              type="button"
              onClick={handleSyncClick}
              disabled={syncing}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 px-3 py-2 rounded-lg transition disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} aria-hidden="true" />
              <span>{syncing ? 'Syncing…' : 'Sync Public Calendar'}</span>
            </button>
          )}
          <a
            href="./snow-load/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 px-3 py-2 rounded-lg transition"
          >
            <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Roof Snow Load</span>
            <ExternalLink className="w-3 h-3" aria-hidden="true" />
          </a>
          <button
            type="button"
            onClick={onBackToMain}
            className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 px-3 py-2 rounded-lg transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Back to Booking Site</span>
          </button>
          {isAdminLoggedIn && (
            <button
              type="button"
              onClick={onAdminLogout}
              className="inline-flex items-center gap-1.5 text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 px-3 py-2 rounded-lg transition"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Logout</span>
            </button>
          )}
        </div>
      </header>

      {firebaseNotice && (
        <div role="alert" className="mb-6 bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-sm">
          {firebaseNotice}
        </div>
      )}

      {adminStatusMessage && (
        <div role="status" className="mb-6 bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-2.5 rounded-xl text-sm font-medium">
          {adminStatusMessage}
        </div>
      )}

      {isAdminLoggedIn ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* LEFT COLUMN */}
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4">
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 col-span-2 grid grid-cols-2 gap-4 text-center">
                <div>
                  <p className="text-2xl font-bold text-emerald-600 tabular-nums">
                    ${yearlyStats.revenue.toLocaleString()}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">Total Revenue ({new Date().getFullYear()})</p>
                </div>
                <div>
                  <p className="text-2xl font-bold text-sky-600 tabular-nums">{yearlyStats.count}</p>
                  <p className="text-xs text-slate-500 mt-0.5">Confirmed Stays ({new Date().getFullYear()})</p>
                </div>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <p className="text-xl font-bold text-teal-600 tabular-nums">{averageStayLength}</p>
                <p className="text-xs text-slate-500 mt-0.5">Avg. Stay Length</p>
              </div>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 text-center">
                <p className="text-xl font-bold text-indigo-600 tabular-nums">${averageBookingValue}</p>
                <p className="text-xs text-slate-500 mt-0.5">Avg. Booking Value</p>
              </div>
            </div>

            <UpcomingBookingsWidget bookings={upcomingBookings} />
            <OccupancyRateWidget rate={occupancyRate} />
            <MonthlyRevenueWidget revenue={monthlyRevenue} />

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
              <h4 className="text-base font-semibold text-slate-800 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-sky-600" aria-hidden="true" />
                AI Pricing Assistant ({GEMINI_MODEL_LABEL})
              </h4>
              <p className="text-xs text-slate-500">
                Suggest optimal nightly rates or comparable Tahoe market rates for next month.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onSuggestPrices('pricing')}
                  disabled={isSuggestingPrices || !geminiApiKey}
                  className="flex-1 bg-sky-600 text-white text-xs font-semibold py-2 px-3 rounded-lg hover:bg-sky-700 transition disabled:bg-slate-400"
                >
                  {isSuggestingPrices ? 'Thinking…' : 'Suggest Our Prices'}
                </button>
                <button
                  type="button"
                  onClick={() => onSuggestPrices('comparables')}
                  disabled={isSuggestingPrices || !geminiApiKey}
                  className="flex-1 bg-indigo-600 text-white text-xs font-semibold py-2 px-3 rounded-lg hover:bg-indigo-700 transition disabled:bg-slate-400"
                >
                  {isSuggestingPrices ? 'Thinking…' : 'Suggest Comp Rates'}
                </button>
              </div>
              {aiError && (
                <p
                  role="alert"
                  className="text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-lg p-2.5 break-words"
                >
                  {aiError}
                </p>
              )}
              {aiSuggestions.pricing && (
                <div className="bg-sky-50 p-3 rounded-lg border border-sky-200 text-xs space-y-2">
                  <p className="font-semibold text-sky-900">
                    Suggested: Base ${aiSuggestions.pricing.basePrice}, Weekend ${aiSuggestions.pricing.weekendPrice}, Holiday ${aiSuggestions.pricing.holidayPrice}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSavePrices(aiSuggestions.pricing!)}
                    className="bg-emerald-600 text-white font-semibold px-2.5 py-1 rounded hover:bg-emerald-700"
                  >
                    Apply to Our Pricing
                  </button>
                </div>
              )}
              {aiSuggestions.comparables && (
                <div className="bg-indigo-50 p-3 rounded-lg border border-indigo-200 text-xs space-y-2">
                  <p className="font-semibold text-indigo-900">
                    Market Comps: Weekday ${aiSuggestions.comparables.weekday}, Weekend ${aiSuggestions.comparables.weekend}, Holiday ${aiSuggestions.comparables.holiday}
                  </p>
                  <button
                    type="button"
                    onClick={() => onSaveMarketRates(aiSuggestions.comparables!)}
                    className="bg-emerald-600 text-white font-semibold px-2.5 py-1 rounded hover:bg-emerald-700"
                  >
                    Apply to Comparables
                  </button>
                </div>
              )}
            </div>

            <PricingEditorWidget prices={prices} onSave={onSavePrices} />
            <DiscountTiersWidget tiers={discountRules} onSave={onSaveDiscounts} />
            <MarketRateWidget rates={marketRates} onSave={onSaveMarketRates} />
            <ContactInfoWidget contactInfo={contactInfo} onSave={onSaveContactInfo} />

            <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-4">
              <div>
                <div className="flex justify-between items-center mb-1">
                  <h4 className="text-sm font-semibold text-slate-800">Gemini API Key (Admin-only)</h4>
                  <button
                    type="button"
                    onClick={() => setShowGeminiInput((v) => !v)}
                    className="text-xs text-sky-600 hover:underline"
                  >
                    {showGeminiInput ? 'Hide' : 'Show/Edit'}
                  </button>
                </div>
                {showGeminiInput && (
                  <div className="flex gap-2 mt-2">
                    <input
                      type="password"
                      value={geminiDraft}
                      onChange={(e) => setGeminiDraft(e.target.value)}
                      className="flex-1 p-2 bg-white border border-slate-300 rounded-lg text-sm"
                      placeholder="Paste Gemini API key"
                    />
                    <button
                      type="button"
                      onClick={() => onSaveGeminiKey(geminiDraft)}
                      className="inline-flex items-center gap-1 bg-slate-800 text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-slate-900"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                )}
              </div>
              <div className="border-t border-slate-200 pt-3">
                <div className="flex justify-between items-center mb-1">
                  <h4 className="text-sm font-semibold text-slate-800">Stripe Publishable Key</h4>
                  <button
                    type="button"
                    onClick={() => setShowStripeInput((v) => !v)}
                    className="text-xs text-sky-600 hover:underline"
                  >
                    {showStripeInput ? 'Hide' : 'Show/Edit'}
                  </button>
                </div>
                {showStripeInput && (
                  <div className="flex gap-2 mt-2">
                    <input
                      type="text"
                      value={stripeDraft}
                      onChange={(e) => setStripeDraft(e.target.value)}
                      className="flex-1 p-2 bg-white border border-slate-300 rounded-lg text-sm"
                      placeholder="pk_live_... or pk_test_..."
                    />
                    <button
                      type="button"
                      onClick={() => onSaveStripeKey(stripeDraft)}
                      className="inline-flex items-center gap-1 bg-slate-800 text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-slate-900"
                    >
                      <Save className="w-3.5 h-3.5" aria-hidden="true" />
                      Save
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN */}
          <div className="space-y-8">
            <div className="space-y-4">
              <h3 className="text-lg font-semibold text-slate-900">Add Calendar Entry</h3>
              <BookingCalendar
                selectedRange={adminDateRange}
                onDateRangeChange={setAdminDateRange}
                bookedDates={bookedDates}
                prices={prices}
                specialDates={holidays}
                onOverlapNotice={setEntryError}
              />
              <div className="space-y-2.5 max-w-md">
                <select
                  value={adminEntry.type}
                  onChange={(e) =>
                    setAdminEntry({ ...adminEntry, type: e.target.value as 'blocked' | 'paid' | 'maintenance' })
                  }
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                >
                  <option value="blocked">Block (Unpaid)</option>
                  <option value="paid">Paid Booking</option>
                  <option value="maintenance">Maintenance</option>
                </select>
                <input
                  type="text"
                  maxLength={120}
                  value={adminEntry.notes}
                  onChange={(e) => setAdminEntry({ ...adminEntry, notes: e.target.value })}
                  className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                  placeholder="Notes or Guest Name"
                />
                {adminEntry.type === 'paid' && (
                  <input
                    type="number"
                    min={0}
                    max={100000}
                    value={adminEntry.amount}
                    onChange={(e) => setAdminEntry({ ...adminEntry, amount: e.target.value })}
                    className="w-full p-2.5 bg-white border border-slate-300 rounded-lg text-sm"
                    placeholder="Amount Paid ($)"
                  />
                )}
                {entryError && <p className="text-xs text-rose-600">{entryError}</p>}
                <button
                  type="button"
                  onClick={handleAddEntryClick}
                  disabled={!adminDateRange[0] || !adminDateRange[1]}
                  className="w-full bg-rose-600 text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-rose-700 transition disabled:bg-slate-400 btn-shadow"
                >
                  Add Entry to Calendar
                </button>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
                <h3 className="text-lg font-semibold text-slate-900">Booking Requests &amp; Blocks</h3>
                <button
                  type="button"
                  onClick={onExportCsv}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold bg-emerald-600 text-white px-3 py-2 rounded-lg hover:bg-emerald-700 transition btn-shadow"
                >
                  <Download className="w-3.5 h-3.5" aria-hidden="true" />
                  Export CSV
                </button>
              </div>

              <div className="bg-slate-100 p-3 rounded-xl border border-slate-200 mb-3 space-y-2 sm:space-y-0 sm:flex sm:items-end sm:gap-2">
                <div className="flex-grow">
                  <label htmlFor="search" className="text-xs font-medium text-slate-600">
                    Search Name
                  </label>
                  <input
                    id="search"
                    type="text"
                    value={bookingSearchTerm}
                    onChange={(e) => setBookingSearchTerm(e.target.value)}
                    placeholder="Guest name…"
                    className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-0.5 text-sm"
                  />
                </div>
                <div className="flex gap-1.5">
                  <input
                    type="date"
                    aria-label="Filter start date"
                    value={bookingDateFilter.start}
                    onChange={(e) => setBookingDateFilter({ ...bookingDateFilter, start: e.target.value })}
                    className="p-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                  <input
                    type="date"
                    aria-label="Filter end date"
                    value={bookingDateFilter.end}
                    onChange={(e) => setBookingDateFilter({ ...bookingDateFilter, end: e.target.value })}
                    className="p-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setBookingSearchTerm('');
                    setBookingDateFilter({ start: '', end: '' });
                  }}
                  className="bg-slate-600 text-white text-xs font-semibold px-3 py-2 rounded-lg hover:bg-slate-700"
                >
                  Clear
                </button>
              </div>

              <div className="space-y-3 max-h-[30rem] overflow-y-auto p-2 bg-slate-50 rounded-xl border border-slate-200">
                {filteredBookings.length > 0 ? (
                  filteredBookings.map((booking) => (
                    <BookingItem
                      key={booking.id}
                      booking={booking}
                      prices={prices}
                      holidays={holidays}
                      discountRules={discountRules}
                      onConfirmAndEmail={handleConfirmAndOpenEmail}
                      onEmailGuest={handleOpenEmailDraft}
                      onDelete={onDeleteBooking}
                      onUpdatePrice={onUpdateBookingPrice}
                    />
                  ))
                ) : (
                  <p className="text-slate-500 text-sm text-center py-6">No bookings match the current filters.</p>
                )}
              </div>
            </div>

            <div>
              <h3 className="text-lg font-semibold mb-3 text-slate-900">Holiday Pricing Dates</h3>
              <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-2 max-h-56 overflow-y-auto">
                {holidays.length > 0 ? (
                  holidays.map((h) => (
                    <div key={h.id} className="flex justify-between items-center bg-white p-2.5 rounded-lg border border-slate-200 text-sm">
                      <div>
                        <p className="font-semibold text-slate-800">{h.name}</p>
                        <p className="text-xs text-slate-500 tabular-nums">{h.date.toLocaleDateString()}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteHoliday(h.id)}
                        aria-label={`Delete holiday ${h.name}`}
                        className="text-rose-500 hover:text-rose-700 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-slate-500">No custom holidays configured.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="max-w-sm mx-auto py-6 space-y-5">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-slate-900">Admin Sign In</h2>
            <p className="text-xs text-slate-500 mt-1">Sign in with your authorized owner account.</p>
          </div>

          <button
            type="button"
            onClick={handleGoogleClick}
            disabled={submittingGoogle}
            className="w-full inline-flex items-center justify-center gap-2.5 bg-white hover:bg-slate-50 text-slate-800 font-semibold py-2.5 px-4 rounded-xl border border-slate-300 shadow-sm transition disabled:opacity-60"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
              />
              <path
                fill="#FBBC05"
                d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
              />
            </svg>
            <span>{submittingGoogle ? 'Opening Google…' : 'Sign in with Google'}</span>
          </button>

          {showOpenInBrowserLink && standaloneUrl && (
            <div className="text-center">
              <a
                href={standaloneUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-semibold text-sky-600 hover:underline"
              >
                <span>Open in Browser to Sign In</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            </div>
          )}

          {loginError && (
            <p role="alert" className="text-rose-600 text-sm text-center bg-rose-50 border border-rose-200 rounded-lg p-2.5">
              {loginError}
            </p>
          )}

          <div className="relative">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-slate-200" />
            </div>
            <div className="relative flex justify-center text-xs">
              <span className="bg-white px-2 text-slate-400">or sign in with email &amp; password</span>
            </div>
          </div>

          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label htmlFor="admin-email" className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                placeholder="admin@example.com"
              />
            </div>
            <div>
              <label htmlFor="admin-password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                id="admin-password"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full p-2.5 border border-slate-300 rounded-lg mt-1 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={submittingLogin}
              className="w-full bg-slate-800 text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-slate-900 transition btn-shadow disabled:bg-slate-400"
            >
              {submittingLogin ? 'Signing in…' : 'Sign In'}
            </button>
          </form>
        </div>
      )}

      {emailDraft && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="email-modal-title"
        >
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="email-modal-title" className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Mail className="w-5 h-5 text-emerald-600" aria-hidden="true" />
                  Send Confirmation Email
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  {emailDraft.justConfirmed
                    ? 'Booking confirmed! Choose how to send the confirmation message below.'
                    : 'Review or edit the confirmation email below.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEmailDraft(null)}
                aria-label="Close confirmation email modal"
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!emailDraft.to.trim() && (
              <p role="alert" className="text-xs font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                No guest email on file — enter an email address or copy the message.
              </p>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="confirm-email-to" className="block text-xs font-semibold text-slate-700 mb-1">
                  To
                </label>
                <input
                  id="confirm-email-to"
                  type="email"
                  value={emailDraft.to}
                  onChange={(e) => setEmailDraft({ ...emailDraft, to: e.target.value })}
                  placeholder="guest@example.com"
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label htmlFor="confirm-email-subject" className="block text-xs font-semibold text-slate-700 mb-1">
                  Subject
                </label>
                <input
                  id="confirm-email-subject"
                  type="text"
                  value={emailDraft.subject}
                  onChange={(e) => setEmailDraft({ ...emailDraft, subject: e.target.value })}
                  className="w-full p-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>

              <div>
                <label htmlFor="confirm-email-body" className="block text-xs font-semibold text-slate-700 mb-1">
                  Message
                </label>
                <textarea
                  id="confirm-email-body"
                  rows={8}
                  value={emailDraft.body}
                  onChange={(e) => setEmailDraft({ ...emailDraft, body: e.target.value })}
                  className="w-full p-2.5 border border-slate-300 rounded-lg text-sm font-normal focus:outline-none focus:ring-2 focus:ring-sky-500"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {emailDraft.to.trim() ? (
                <>
                  <a
                    href={buildGmailComposeUrl(emailDraft)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 bg-emerald-600 text-white text-sm font-semibold px-3.5 py-2 rounded-lg hover:bg-emerald-700 transition"
                  >
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    Open in Gmail
                  </a>
                  <a
                    href={buildMailtoUrl(emailDraft)}
                    className="inline-flex items-center gap-1.5 bg-sky-600 text-white text-sm font-semibold px-3.5 py-2 rounded-lg hover:bg-sky-700 transition"
                  >
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    Open in Mail App
                  </a>
                </>
              ) : (
                <>
                  <span className="inline-flex items-center gap-1.5 bg-slate-200 text-slate-400 text-sm font-semibold px-3.5 py-2 rounded-lg cursor-not-allowed">
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                    Open in Gmail
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-slate-200 text-slate-400 text-sm font-semibold px-3.5 py-2 rounded-lg cursor-not-allowed">
                    <Mail className="w-4 h-4" aria-hidden="true" />
                    Open in Mail App
                  </span>
                </>
              )}

              <button
                type="button"
                onClick={handleCopyEmailText}
                className="inline-flex items-center gap-1.5 bg-slate-100 text-slate-700 border border-slate-300 text-sm font-semibold px-3.5 py-2 rounded-lg hover:bg-slate-200 transition"
              >
                {copiedField === 'body' ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-600" aria-hidden="true" />
                    Copied!
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" aria-hidden="true" />
                    Copy Email Text
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setEmailDraft(null)}
                className="ml-auto text-sm font-semibold text-slate-600 px-3 py-2 rounded-lg hover:bg-slate-100 transition"
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
