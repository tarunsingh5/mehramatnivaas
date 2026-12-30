import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, BadgeDollarSign, Car, Heart, MapPin, Snowflake } from 'lucide-react';
import { fetchTahoeRoadConditions, type TahoeRoadConditions } from '../lib/roads';
import type { Booking, DateRange, DiscountTier, Holiday, MarketRates, Prices, WeatherPeriod } from '../types/booking';
import { BookingCalendar } from './BookingCalendar';
import { BookingSummaryForm } from './BookingSummaryForm';
import { RoadConditionsSection, RoadStatusHeroPill } from './RoadConditionsSection';
import { WeatherWidget } from './WeatherWidget';

interface MainViewProps {
  dateRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  bookedDates: Pick<Booking, 'startDate' | 'endDate'>[];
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
  onOverlapNotice: (msg: string | null) => void;
  overlapNotice: string | null;
  isSubmittingZelle: boolean;
  isRedirectingStripe: boolean;
  stripeReady: boolean;
  firebaseReady: boolean;
  firebaseNotice: string | null;
  onRequestBooking: () => void;
  onPayWithCard: (cardTotal: number) => void;
  onOpenAdmin: () => void;
  prices: Prices;
  holidays: Holiday[];
  marketRates: MarketRates;
  weather: WeatherPeriod[] | null;
  weatherError: boolean;
}

export function MainView({
  dateRange,
  onDateRangeChange,
  bookedDates,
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
  onOverlapNotice,
  overlapNotice,
  isSubmittingZelle,
  isRedirectingStripe,
  stripeReady,
  firebaseReady,
  firebaseNotice,
  onRequestBooking,
  onPayWithCard,
  onOpenAdmin,
  prices,
  holidays,
  weather,
  weatherError,
}: MainViewProps) {
  const [roads, setRoads] = useState<TahoeRoadConditions | null>(null);
  const [roadsLoading, setRoadsLoading] = useState(true);
  const [roadsError, setRoadsError] = useState<string | null>(null);

  const loadRoads = useCallback((signal?: AbortSignal) => {
    setRoadsLoading(true);
    setRoadsError(null);
    fetchTahoeRoadConditions(signal)
      .then((data) => {
        if (!signal?.aborted) {
          setRoads(data);
        }
      })
      .catch((err: unknown) => {
        if (!signal?.aborted) {
          setRoadsError(err instanceof Error ? err.message : 'Unable to load road conditions.');
        }
      })
      .finally(() => {
        if (!signal?.aborted) {
          setRoadsLoading(false);
        }
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    loadRoads(controller.signal);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        loadRoads();
      }
    }, 5 * 60 * 1000);

    return () => {
      controller.abort();
      window.clearInterval(interval);
    };
  }, [loadRoads]);

  return (
    <div className="w-full max-w-6xl mx-auto">
      <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-t-2xl shadow-lg bg-slate-800">
        <img
          src="./images/hero-tahoe.jpg"
          className="w-full h-full object-cover"
          alt="Scenic Sierra Nevada lake and pine trees in winter"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/20 to-slate-950/15" />
        <div className="absolute top-4 left-4 z-10">
          <RoadStatusHeroPill roads={roads} loading={roadsLoading} />
        </div>
        <div className="absolute top-4 right-4 z-10">
          <WeatherWidget weather={weather} error={weatherError} />
        </div>
        <div className="absolute bottom-0 left-0 p-6 sm:p-8">
          <h1 className="text-3xl sm:text-5xl font-extrabold text-white tracking-tight">Mehramat Nivaas</h1>
          <p className="text-sm sm:text-lg text-slate-200 mt-1">South Lake Tahoe, CA 96150</p>
        </div>
      </div>

      <main className="bg-white rounded-b-2xl shadow-xl p-6 sm:p-10 border-x border-b border-slate-200">
        {firebaseNotice && (
          <div
            role="alert"
            className="mb-8 flex items-start gap-2.5 bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-xl text-sm"
          >
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
            <span>{firebaseNotice}</span>
          </div>
        )}

        <section className="text-center mb-12 fade-in-section">
          <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Your Private Sierra Escape Awaits</h2>
          <p className="mt-2 text-slate-500 max-w-2xl mx-auto">
            Unwind, explore, and create memories at your home in the heart of South Lake Tahoe.
          </p>

          <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-center p-5 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all">
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-sky-100 text-sky-600 mb-3">
                <Heart className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800">A Personal Touch</h3>
              <p className="mt-1 text-sm text-slate-500">
                Enjoy a cozy, curated space filled with personal touches, not a sterile rental.
              </p>
            </div>
            <div className="text-center p-5 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all">
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-emerald-100 text-emerald-600 mb-3">
                <MapPin className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800">Prime Location</h3>
              <p className="mt-1 text-sm text-slate-500">
                Steps from hiking trails and a short drive to the lake and local favorites.
              </p>
            </div>
            <div className="text-center p-5 rounded-xl border border-slate-100 hover:border-slate-200 hover:shadow-md transition-all">
              <div className="inline-flex items-center justify-center h-12 w-12 rounded-full bg-amber-100 text-amber-600 mb-3">
                <BadgeDollarSign className="w-6 h-6" aria-hidden="true" />
              </div>
              <h3 className="text-lg font-semibold text-slate-800">Friends &amp; Family Rate</h3>
              <p className="mt-1 text-sm text-slate-500">
                Exclusive pricing and a warm welcome, reserved just for our favorite people.
              </p>
            </div>
          </div>
        </section>

        <section className="border-t border-slate-200 pt-10 grid grid-cols-1 lg:grid-cols-2 gap-8 items-start fade-in-section">
          <div className="flex flex-col items-center">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 mb-4">Plan Your Escape</h2>
            <BookingCalendar
              selectedRange={dateRange}
              onDateRangeChange={onDateRangeChange}
              bookedDates={bookedDates}
              prices={prices}
              specialDates={holidays}
              onOverlapNotice={onOverlapNotice}
            />
            {overlapNotice && (
              <p role="status" className="mt-3 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 max-w-md text-center">
                {overlapNotice}
              </p>
            )}
          </div>

          <BookingSummaryForm
            dateRange={dateRange}
            numberOfNights={numberOfNights}
            totalPrice={totalPrice}
            marketPrice={marketPrice}
            appliedDiscount={appliedDiscount}
            guestName={guestName}
            setGuestName={setGuestName}
            guestPhone={guestPhone}
            setGuestPhone={setGuestPhone}
            guestEmail={guestEmail}
            setGuestEmail={setGuestEmail}
            verifiedUserEmail={verifiedUserEmail}
            onGuestSignOut={onGuestSignOut}
            showOpenInBrowserLink={showOpenInBrowserLink}
            formError={formError}
            isSubmittingZelle={isSubmittingZelle}
            isRedirectingStripe={isRedirectingStripe}
            stripeReady={stripeReady}
            firebaseReady={firebaseReady}
            onRequestBooking={onRequestBooking}
            onPayWithCard={onPayWithCard}
          />
        </section>

        <RoadConditionsSection
          roads={roads}
          loading={roadsLoading}
          error={roadsError}
          onRefresh={() => loadRoads()}
        />

        <footer className="mt-10 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-slate-400">
          <a
            href="#road-conditions"
            className="inline-flex items-center gap-1 hover:text-slate-600 transition-colors"
          >
            <Car className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Live Road Conditions</span>
          </a>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <a
            href="./snow-load/"
            className="inline-flex items-center gap-1 hover:text-slate-600 transition-colors"
          >
            <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Roof Snow Load</span>
          </a>
          <span aria-hidden="true" className="text-slate-300">·</span>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="hover:text-slate-600 hover:underline transition-colors"
          >
            Admin Login
          </button>
        </footer>
      </main>
    </div>
  );
}
