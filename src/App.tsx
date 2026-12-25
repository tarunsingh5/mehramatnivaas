import { useEffect, useMemo, useState } from 'react';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { AdminView } from './components/AdminView';
import { ConfirmationModal } from './components/ConfirmationModal';
import { MainView } from './components/MainView';
import { PaymentStatusModal } from './components/PaymentStatusModal';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getFirebaseServices,
  httpsCallable,
  initFirebase,
  onAuthStateChanged,
  onSnapshot,
  query,
  setDoc,
  signInAnonymously,
  signInWithEmailAndPassword,
  signOut,
  Timestamp,
  updateDoc,
} from './lib/firebase';
import { suggestRatesWithGemini } from './lib/gemini';
import {
  calculateMarketTotal,
  calculateStayTotal,
  computeOccupancyRate,
  diffLocalNights,
  getAppliedDiscount,
  isRangeAvailable,
  startOfLocalDay,
} from './lib/pricing';
import { fetchTahoeWeather } from './lib/weather';
import type {
  AiComparableSuggestion,
  AiPriceSuggestions,
  AiPricingSuggestion,
  Booking,
  ContactInfo,
  DateRange,
  DiscountTier,
  Holiday,
  MarketRates,
  Prices,
  WeatherPeriod,
} from './types/booking';

const DEFAULT_PRICES: Prices = { basePrice: 200, weekendPrice: 250, holidayPrice: 300 };
const DEFAULT_DISCOUNTS: DiscountTier[] = [
  { nights: 7, percentage: 15 },
  { nights: 3, percentage: 5 },
];
const DEFAULT_MARKET_RATES: MarketRates = { weekday: 500, weekend: 650, holiday: 800 };
const DEFAULT_CONTACT: ContactInfo = { contactName: 'Host', zelleNumber: '', houseRulesLink: '' };

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

export default function App() {
  const [view, setView] = useState<'main' | 'admin'>(() =>
    window.location.hash === '#admin' ? 'admin' : 'main'
  );
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [firebaseNotice, setFirebaseNotice] = useState<string | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [adminStatusMessage, setAdminStatusMessage] = useState<string | null>(null);

  const [dateRange, setDateRange] = useState<DateRange>([null, null]);
  const [overlapNotice, setOverlapNotice] = useState<string | null>(null);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [formError, setFormError] = useState('');
  const [isSubmittingZelle, setIsSubmittingZelle] = useState(false);
  const [isRedirectingStripe, setIsRedirectingStripe] = useState(false);

  const [showConfirmationModal, setShowConfirmationModal] = useState(false);
  const [showPaymentStatusModal, setShowPaymentStatusModal] = useState(false);
  const [paymentStatus, setPaymentStatus] = useState<'success' | 'cancel' | null>(null);

  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [prices, setPrices] = useState<Prices>(DEFAULT_PRICES);
  const [discountRules, setDiscountRules] = useState<DiscountTier[]>(DEFAULT_DISCOUNTS);
  const [marketRates, setMarketRates] = useState<MarketRates>(DEFAULT_MARKET_RATES);
  const [contactInfo, setContactInfo] = useState<ContactInfo>(DEFAULT_CONTACT);
  const [holidays, setHolidays] = useState<Holiday[]>([]);

  const [geminiApiKey, setGeminiApiKey] = useState('');
  const [stripeKey, setStripeKey] = useState('');
  const [stripe, setStripe] = useState<Stripe | null>(null);
  const [aiSuggestions, setAiSuggestions] = useState<AiPriceSuggestions>({ pricing: null, comparables: null });
  const [isSuggestingPrices, setIsSuggestingPrices] = useState(false);

  const [bookingSearchTerm, setBookingSearchTerm] = useState('');
  const [bookingDateFilter, setBookingDateFilter] = useState({ start: '', end: '' });

  const [weather, setWeather] = useState<WeatherPeriod[] | null>(null);
  const [weatherError, setWeatherError] = useState(false);

  const [startDate, endDate] = dateRange;

  const showStatus = (msg: string) => {
    setAdminStatusMessage(msg);
    window.setTimeout(() => setAdminStatusMessage((curr) => (curr === msg ? null : curr)), 3000);
  };

  // Sync URL hash <-> view
  useEffect(() => {
    const onHashChange = () => {
      setView(window.location.hash === '#admin' ? 'admin' : 'main');
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const navigateView = (next: 'main' | 'admin') => {
    setView(next);
    window.location.hash = next === 'admin' ? '#admin' : '';
  };

  // Fetch NWS Tahoe weather independently of Firebase
  useEffect(() => {
    const controller = new AbortController();
    fetchTahoeWeather(controller.signal)
      .then((periods) => {
        setWeather(periods);
        setWeatherError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setWeatherError(true);
      });
    return () => controller.abort();
  }, []);

  // Initialize Firebase gracefully & subscribe to public data
  useEffect(() => {
    let active = true;
    const unsubs: Array<() => void> = [];

    initFirebase().then((result) => {
      if (!active) return;
      if (!result.ready) {
        setFirebaseNotice(result.error);
        return;
      }

      setFirebaseReady(true);
      const { auth, db } = getFirebaseServices();

      const unsubAuth = onAuthStateChanged(auth, (user) => {
        setIsAdminLoggedIn(Boolean(user && !user.isAnonymous));
      });
      unsubs.push(unsubAuth);

      const handleListenError = (label: string) => (err: Error) => {
        console.warn(`Firestore listener error (${label}):`, err.message);
        setFirebaseNotice('Some live calendar data could not be loaded right now. Please try refreshing.');
      };

      unsubs.push(
        onSnapshot(
          query(collection(db, 'bookings')),
          (snapshot) => {
            const list: Booking[] = [];
            snapshot.forEach((d) => {
              const data = d.data();
              if (!data.startDate?.toDate || !data.endDate?.toDate) return;
              list.push({
                id: d.id,
                startDate: data.startDate.toDate(),
                endDate: data.endDate.toDate(),
                guestName: String(data.guestName ?? ''),
                guestPhone: String(data.guestPhone ?? ''),
                guestEmail: String(data.guestEmail ?? ''),
                totalPrice: Number(data.totalPrice ?? 0),
                type: data.type ?? 'pending',
              });
            });
            setAllBookings(list.sort((a, b) => b.startDate.getTime() - a.startDate.getTime()));
          },
          handleListenError('bookings')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'config', 'prices'),
          (snap) => {
            if (snap.exists()) setPrices(snap.data() as Prices);
          },
          handleListenError('prices')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'config', 'discounts'),
          (snap) => {
            if (snap.exists() && Array.isArray(snap.data().tiers)) {
              setDiscountRules(snap.data().tiers as DiscountTier[]);
            }
          },
          handleListenError('discounts')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'config', 'marketRates'),
          (snap) => {
            if (snap.exists()) setMarketRates(snap.data() as MarketRates);
          },
          handleListenError('marketRates')
        )
      );

      unsubs.push(
        onSnapshot(
          doc(db, 'config', 'contactInfo'),
          (snap) => {
            if (snap.exists()) setContactInfo(snap.data() as ContactInfo);
          },
          handleListenError('contactInfo')
        )
      );

      unsubs.push(
        onSnapshot(
          query(collection(db, 'holidays')),
          (snapshot) => {
            const list: Holiday[] = [];
            snapshot.forEach((d) => {
              const data = d.data();
              if (!data.date?.toDate) return;
              list.push({ id: d.id, name: String(data.name ?? 'Holiday'), date: data.date.toDate() });
            });
            setHolidays(list.sort((a, b) => a.date.getTime() - b.date.getTime()));
          },
          handleListenError('holidays')
        )
      );

      // Read Stripe publishable key from config/publicKeys first, then fall back to legacy config/keys
      unsubs.push(
        onSnapshot(
          doc(db, 'config', 'keys'),
          (snap) => {
            if (snap.exists()) {
              const data = snap.data();
              if (typeof data.stripe_publishable === 'string') {
                setStripeKey(data.stripe_publishable);
              }
            }
          },
          () => {
            // Silently ignore if config/keys is locked down to admins
          }
        )
      );
      unsubs.push(
        onSnapshot(
          doc(db, 'config', 'publicKeys'),
          (snap) => {
            if (snap.exists() && typeof snap.data().stripe_publishable === 'string') {
              setStripeKey(snap.data().stripe_publishable);
            }
          },
          () => {
            // Optional hardened doc
          }
        )
      );
    });

    return () => {
      active = false;
      unsubs.forEach((fn) => fn());
    };
  }, []);

  // Load Gemini key only after Admin signs in (prefers hardened config/adminKeys, falls back to legacy config/keys)
  useEffect(() => {
    if (!firebaseReady || !isAdminLoggedIn) {
      setGeminiApiKey('');
      return;
    }
    const { db } = getFirebaseServices();
    const unsubAdminKeys = onSnapshot(
      doc(db, 'config', 'adminKeys'),
      (snap) => {
        if (snap.exists() && typeof snap.data().gemini === 'string') {
          setGeminiApiKey(snap.data().gemini);
        }
      },
      () => {}
    );
    const unsubLegacyKeys = onSnapshot(
      doc(db, 'config', 'keys'),
      (snap) => {
        if (snap.exists() && typeof snap.data().gemini === 'string') {
          setGeminiApiKey((curr) => curr || snap.data().gemini);
        }
      },
      () => {}
    );
    return () => {
      unsubAdminKeys();
      unsubLegacyKeys();
    };
  }, [firebaseReady, isAdminLoggedIn]);

  // Initialize Stripe.js when publishable key is available
  useEffect(() => {
    if (!stripeKey) {
      setStripe(null);
      return;
    }
    let cancelled = false;
    loadStripe(stripeKey)
      .then((instance) => {
        if (!cancelled) setStripe(instance);
      })
      .catch((err) => console.error('Failed to initialize Stripe:', err));
    return () => {
      cancelled = true;
    };
  }, [stripeKey]);

  // Handle Stripe Checkout return redirect
  useEffect(() => {
    if (!firebaseReady) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('stripe_payment');
    if (!result) return;

    const finalize = async () => {
      if (result === 'success') {
        const stored = sessionStorage.getItem('pendingBooking');
        if (stored) {
          try {
            const bookingData = JSON.parse(stored);
            const { db } = getFirebaseServices();
            await addDoc(collection(db, 'bookings'), {
              ...bookingData,
              startDate: Timestamp.fromDate(new Date(bookingData.startDate)),
              endDate: Timestamp.fromDate(new Date(bookingData.endDate)),
              type: 'paid',
            });
            sessionStorage.removeItem('pendingBooking');
            setGuestName(String(bookingData.guestName ?? ''));
          } catch (err) {
            console.error('Failed to record paid booking after redirect:', err);
          }
        }
        setPaymentStatus('success');
        setShowPaymentStatusModal(true);
      } else if (result === 'cancel') {
        sessionStorage.removeItem('pendingBooking');
        setPaymentStatus('cancel');
        setShowPaymentStatusModal(true);
      }
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);
    };

    void finalize();
  }, [firebaseReady]);

  // Derived pricing & metrics
  const numberOfNights = useMemo(() => diffLocalNights(startDate, endDate), [startDate, endDate]);
  const appliedDiscount = useMemo(
    () => getAppliedDiscount(startDate, endDate, discountRules),
    [startDate, endDate, discountRules]
  );
  const totalPrice = useMemo(
    () => calculateStayTotal(startDate, endDate, prices, holidays, discountRules),
    [startDate, endDate, prices, holidays, discountRules]
  );
  const marketPrice = useMemo(
    () => calculateMarketTotal(startDate, endDate, marketRates, holidays),
    [startDate, endDate, marketRates, holidays]
  );

  const confirmedBookings = useMemo(
    () => allBookings.filter((b) => b.type === 'confirmed' || b.type === 'paid'),
    [allBookings]
  );
  const yearlyStats = useMemo(() => {
    const year = new Date().getFullYear();
    const list = confirmedBookings.filter((b) => b.startDate.getFullYear() === year);
    return {
      revenue: list.reduce((sum, b) => sum + (b.totalPrice || 0), 0),
      count: list.length,
    };
  }, [confirmedBookings]);

  const averageStayLength = useMemo(() => {
    if (confirmedBookings.length === 0) return 'N/A';
    const nights = confirmedBookings.reduce((sum, b) => sum + diffLocalNights(b.startDate, b.endDate), 0);
    return `${(nights / confirmedBookings.length).toFixed(1)} nights`;
  }, [confirmedBookings]);

  const averageBookingValue = useMemo(() => {
    if (confirmedBookings.length === 0) return '0';
    const rev = confirmedBookings.reduce((sum, b) => sum + (b.totalPrice || 0), 0);
    return Math.round(rev / confirmedBookings.length).toLocaleString();
  }, [confirmedBookings]);

  const upcomingBookings = useMemo(() => {
    const today = startOfLocalDay(new Date());
    return confirmedBookings
      .filter((b) => startOfLocalDay(b.startDate) >= today)
      .sort((a, b) => a.startDate.getTime() - b.startDate.getTime())
      .slice(0, 4);
  }, [confirmedBookings]);

  const occupancyRate = useMemo(() => computeOccupancyRate(allBookings), [allBookings]);

  const monthlyRevenue = useMemo(() => {
    const map: Record<string, number> = {};
    const year = new Date().getFullYear();
    confirmedBookings
      .filter((b) => b.startDate.getFullYear() === year)
      .forEach((b) => {
        const m = b.startDate.toLocaleString('default', { month: 'short' });
        map[m] = (map[m] || 0) + (b.totalPrice || 0);
      });
    const order = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return Object.entries(map).sort(([a], [b]) => order.indexOf(a) - order.indexOf(b));
  }, [confirmedBookings]);

  const filteredBookings = useMemo(() => {
    const term = bookingSearchTerm.toLowerCase();
    return allBookings.filter((b) => {
      const nameMatch = (b.guestName || '').toLowerCase().includes(term);
      if (!bookingDateFilter.start || !bookingDateFilter.end) return nameMatch;
      const fs = new Date(`${bookingDateFilter.start}T00:00:00`);
      const fe = new Date(`${bookingDateFilter.end}T23:59:59`);
      return nameMatch && b.startDate <= fe && b.endDate >= fs;
    });
  }, [allBookings, bookingSearchTerm, bookingDateFilter]);

  // Actions
  const validateGuestForm = (): boolean => {
    if (!guestName.trim() || !guestPhone.trim() || !guestEmail.trim()) {
      setFormError('Please fill out your name, phone number, and email address.');
      return false;
    }
    if (!isValidEmail(guestEmail.trim())) {
      setFormError('Please enter a valid email address.');
      return false;
    }
    if (!startDate || !endDate || !isRangeAvailable(startDate, endDate, allBookings)) {
      setFormError('Selected dates overlap an existing booking. Please choose a different range.');
      return false;
    }
    setFormError('');
    return true;
  };

  const handleRequestBooking = async () => {
    if (!validateGuestForm() || !startDate || !endDate) return;
    setIsSubmittingZelle(true);
    try {
      const { db } = getFirebaseServices();
      await addDoc(collection(db, 'bookings'), {
        startDate: Timestamp.fromDate(startOfLocalDay(startDate)),
        endDate: Timestamp.fromDate(startOfLocalDay(endDate)),
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim(),
        totalPrice,
        type: 'pending',
      });
      setShowConfirmationModal(true);
    } catch (err) {
      console.error('Booking request failed:', err);
      setFormError('Could not submit your booking request. Please try again.');
    } finally {
      setIsSubmittingZelle(false);
    }
  };

  const handlePayWithCard = async (cardTotal: number) => {
    if (!validateGuestForm() || !startDate || !endDate) return;
    if (!stripe) {
      setFormError('Card checkout is not ready yet. Please try again in a moment.');
      return;
    }
    setIsRedirectingStripe(true);
    try {
      const pendingBooking = {
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: guestEmail.trim(),
        startDate: startOfLocalDay(startDate).toISOString(),
        endDate: startOfLocalDay(endDate).toISOString(),
        totalPrice,
      };
      sessionStorage.setItem('pendingBooking', JSON.stringify(pendingBooking));

      const { functions } = getFirebaseServices();
      const createCheckout = httpsCallable<
        { totalPrice: number; startDate: string; endDate: string },
        { id?: string; url?: string }
      >(functions, 'createStripeCheckout');

      const { data } = await createCheckout({
        totalPrice: cardTotal,
        startDate: startDate.toLocaleDateString(),
        endDate: endDate.toLocaleDateString(),
      });

      if (data.url) {
        window.location.assign(data.url);
        return;
      }
      if (data.id) {
        const { error } = await stripe.redirectToCheckout({ sessionId: data.id });
        if (error) throw error;
        return;
      }
      throw new Error('Missing checkout session from payment server.');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unknown payment error';
      setFormError(`Could not initiate card payment: ${message}`);
      sessionStorage.removeItem('pendingBooking');
      setIsRedirectingStripe(false);
    }
  };

  const handleCloseModal = () => {
    setShowConfirmationModal(false);
    setShowPaymentStatusModal(false);
    setPaymentStatus(null);
    setDateRange([null, null]);
    setGuestName('');
    setGuestPhone('');
    setGuestEmail('');
  };

  const handleAdminLogin = async (email: string, password: string) => {
    setLoginError('');
    try {
      const { auth } = getFirebaseServices();
      await signInWithEmailAndPassword(auth, email, password);
    } catch {
      setLoginError('Invalid email or password. Please try again.');
    }
  };

  const handleAdminLogout = async () => {
    const { auth } = getFirebaseServices();
    await signOut(auth);
    await signInAnonymously(auth).catch(() => {});
  };

  const handleAddEntry = async (
    range: DateRange,
    entry: { type: 'blocked' | 'paid' | 'maintenance'; notes: string; amount: string }
  ) => {
    const [s, e] = range;
    if (!s || !e) return;
    const { db } = getFirebaseServices();
    const mapped =
      entry.type === 'paid'
        ? {
            guestName: entry.notes || 'Paid Booking',
            totalPrice: Number(entry.amount) || 0,
            type: 'confirmed',
          }
        : entry.type === 'maintenance'
          ? { guestName: entry.notes || 'Maintenance', totalPrice: 0, type: 'maintenance' }
          : { guestName: entry.notes || 'Admin Blocked', totalPrice: 0, type: 'blocked' };

    await addDoc(collection(db, 'bookings'), {
      startDate: Timestamp.fromDate(startOfLocalDay(s)),
      endDate: Timestamp.fromDate(startOfLocalDay(e)),
      guestPhone: '-',
      guestEmail: '-',
      ...mapped,
    });
    showStatus('Calendar entry added.');
  };

  const handleConfirmBooking = async (id: string) => {
    const { db } = getFirebaseServices();
    await updateDoc(doc(db, 'bookings', id), { type: 'confirmed' });
    showStatus('Booking confirmed.');
  };

  const handleDeleteBooking = async (id: string) => {
    const { db } = getFirebaseServices();
    await deleteDoc(doc(db, 'bookings', id));
    showStatus('Entry deleted.');
  };

  const handleUpdateBookingPrice = async (id: string, price: number) => {
    const { db } = getFirebaseServices();
    await updateDoc(doc(db, 'bookings', id), { totalPrice: price });
    showStatus('Booking price updated.');
  };

  const handleSavePrices = async (next: Prices) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'prices'), next, { merge: true });
    showStatus('Nightly pricing saved.');
  };

  const handleSaveDiscounts = async (next: DiscountTier[]) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'discounts'), { tiers: next });
    showStatus('Discount tiers saved.');
  };

  const handleSaveMarketRates = async (next: MarketRates) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'marketRates'), next, { merge: true });
    showStatus('Market rates saved.');
  };

  const handleSaveContactInfo = async (next: ContactInfo) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'contactInfo'), next, { merge: true });
    showStatus('Contact info saved.');
  };

  const handleDeleteHoliday = async (id: string) => {
    const { db } = getFirebaseServices();
    await deleteDoc(doc(db, 'holidays', id));
    showStatus('Holiday deleted.');
  };

  const handleSaveGeminiKey = async (key: string) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'adminKeys'), { gemini: key }, { merge: true }).catch(() =>
      setDoc(doc(db, 'config', 'keys'), { gemini: key }, { merge: true })
    );
    setGeminiApiKey(key);
    showStatus('Gemini API key saved.');
  };

  const handleSaveStripeKey = async (key: string) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'keys'), { stripe_publishable: key }, { merge: true });
    setStripeKey(key);
    showStatus('Stripe publishable key saved.');
  };

  const handleSuggestPrices = async (type: 'pricing' | 'comparables') => {
    if (!geminiApiKey) return;
    setIsSuggestingPrices(true);
    setAiSuggestions((prev) => ({ ...prev, [type]: null }));
    try {
      const suggestion = await suggestRatesWithGemini(type, geminiApiKey, prices, holidays);
      if (type === 'pricing') {
        setAiSuggestions((prev) => ({ ...prev, pricing: suggestion as AiPricingSuggestion }));
      } else {
        setAiSuggestions((prev) => ({ ...prev, comparables: suggestion as AiComparableSuggestion }));
      }
    } catch (err) {
      console.error('AI suggestion failed:', err);
      showStatus('AI suggestion failed. Please check your Gemini API key.');
    } finally {
      setIsSuggestingPrices(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Guest Name', 'Email', 'Phone', 'Check-in', 'Check-out', 'Nights', 'Total Price', 'Status'];
    const rows = allBookings.map((b) =>
      [
        `"${(b.guestName || '').replace(/"/g, '""')}"`,
        `"${(b.guestEmail || '').replace(/"/g, '""')}"`,
        `"${(b.guestPhone || '').replace(/"/g, '""')}"`,
        b.startDate.toLocaleDateString(),
        b.endDate.toLocaleDateString(),
        diffLocalNights(b.startDate, b.endDate),
        b.totalPrice || 0,
        b.type,
      ].join(',')
    );
    const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'mehramat_nivaas_bookings.csv';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="min-h-screen py-6 px-3 sm:px-6 flex items-start justify-center">
      <ConfirmationModal
        show={showConfirmationModal}
        onClose={handleCloseModal}
        guestName={guestName}
        startDate={startDate}
        endDate={endDate}
        totalPrice={totalPrice}
        contactInfo={contactInfo}
      />
      <PaymentStatusModal
        show={showPaymentStatusModal}
        onClose={handleCloseModal}
        status={paymentStatus}
        guestName={guestName}
      />

      {view === 'main' ? (
        <MainView
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          bookedDates={allBookings}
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
          formError={formError}
          overlapNotice={overlapNotice}
          onOverlapNotice={setOverlapNotice}
          isSubmittingZelle={isSubmittingZelle}
          isRedirectingStripe={isRedirectingStripe}
          stripeReady={Boolean(stripe)}
          firebaseReady={firebaseReady}
          firebaseNotice={firebaseNotice}
          onRequestBooking={handleRequestBooking}
          onPayWithCard={handlePayWithCard}
          onOpenAdmin={() => navigateView('admin')}
          prices={prices}
          contactInfo={contactInfo}
          holidays={holidays}
          marketRates={marketRates}
          weather={weather}
          weatherError={weatherError}
        />
      ) : (
        <AdminView
          isAdminLoggedIn={isAdminLoggedIn}
          onAdminLogin={handleAdminLogin}
          onAdminLogout={handleAdminLogout}
          loginError={loginError}
          onBackToMain={() => navigateView('main')}
          allBookings={allBookings}
          filteredBookings={filteredBookings}
          bookedDates={allBookings}
          bookingSearchTerm={bookingSearchTerm}
          setBookingSearchTerm={setBookingSearchTerm}
          bookingDateFilter={bookingDateFilter}
          setBookingDateFilter={setBookingDateFilter}
          onConfirmBooking={handleConfirmBooking}
          onDeleteBooking={handleDeleteBooking}
          onUpdateBookingPrice={handleUpdateBookingPrice}
          onAddEntry={handleAddEntry}
          onExportCsv={handleExportCsv}
          prices={prices}
          onSavePrices={handleSavePrices}
          discountRules={discountRules}
          onSaveDiscounts={handleSaveDiscounts}
          marketRates={marketRates}
          onSaveMarketRates={handleSaveMarketRates}
          contactInfo={contactInfo}
          onSaveContactInfo={handleSaveContactInfo}
          holidays={holidays}
          onDeleteHoliday={handleDeleteHoliday}
          yearlyStats={yearlyStats}
          averageStayLength={averageStayLength}
          averageBookingValue={averageBookingValue}
          upcomingBookings={upcomingBookings}
          occupancyRate={occupancyRate}
          monthlyRevenue={monthlyRevenue}
          geminiApiKey={geminiApiKey}
          stripeKey={stripeKey}
          onSaveGeminiKey={handleSaveGeminiKey}
          onSaveStripeKey={handleSaveStripeKey}
          aiSuggestions={aiSuggestions}
          isSuggestingPrices={isSuggestingPrices}
          onSuggestPrices={handleSuggestPrices}
          firebaseNotice={firebaseNotice}
          adminStatusMessage={adminStatusMessage}
        />
      )}
    </div>
  );
}
