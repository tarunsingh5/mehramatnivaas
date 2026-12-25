import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { loadStripe, type Stripe } from '@stripe/stripe-js';
import { AdminView } from './components/AdminView';
import { ConfirmationModal } from './components/ConfirmationModal';
import { MainView } from './components/MainView';
import { PaymentStatusModal } from './components/PaymentStatusModal';
import {
  collection,
  doc,
  getDoc,
  getFirebaseServices,
  httpsCallable,
  initFirebase,
  onAuthStateChanged,
  onSnapshot,
  query,
  setDoc,
  signInAdminWithGoogle,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithGoogle,
  signOut,
  Timestamp,
  verifyAdminAccess,
  writeBatch,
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
  AvailabilityEntry,
  Booking,
  BookingType,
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
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(email);
}

function isValidPhone(phone: string): boolean {
  return /^[0-9+().\s-]{7,40}$/.test(phone) && /[0-9]/.test(phone);
}

function escapeCsvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}

interface VerifiedUser {
  uid: string;
  email: string;
  displayName: string;
}

export default function App() {
  const [view, setView] = useState<'main' | 'admin'>(() =>
    window.location.hash === '#admin' ? 'admin' : 'main'
  );
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [authUid, setAuthUid] = useState<string | null>(null);
  const [firebaseNotice, setFirebaseNotice] = useState<string | null>(null);
  const [verifiedUser, setVerifiedUser] = useState<VerifiedUser | null>(null);
  const [isAdminLoggedIn, setIsAdminLoggedIn] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [showOpenInBrowserLink, setShowOpenInBrowserLink] = useState(false);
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
  const [paymentStatus, setPaymentStatus] = useState<'success' | 'cancel' | 'error' | null>(null);
  const [paymentErrorMessage, setPaymentErrorMessage] = useState<string | undefined>(undefined);

  // Public PII-free availability vs. admin-only full bookings
  const [availability, setAvailability] = useState<AvailabilityEntry[]>([]);
  const [availabilityLoaded, setAvailabilityLoaded] = useState(false);
  const [allBookings, setAllBookings] = useState<Booking[]>([]);
  const [bookingsLoaded, setBookingsLoaded] = useState(false);
  const didAutoSyncRef = useRef(false);
  const viewRef = useRef<'main' | 'admin'>(view);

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
  const [aiError, setAiError] = useState<string | null>(null);

  const [bookingSearchTerm, setBookingSearchTerm] = useState('');
  const [bookingDateFilter, setBookingDateFilter] = useState({ start: '', end: '' });

  const [weather, setWeather] = useState<WeatherPeriod[] | null>(null);
  const [weatherError, setWeatherError] = useState(false);

  const [startDate, endDate] = dateRange;

  useEffect(() => {
    viewRef.current = view;
  }, [view]);

  const bookedDates = useMemo(
    () => (isAdminLoggedIn && bookingsLoaded ? allBookings : availability),
    [isAdminLoggedIn, bookingsLoaded, allBookings, availability]
  );

  const showStatus = useCallback((msg: string) => {
    setAdminStatusMessage(msg);
    window.setTimeout(() => setAdminStatusMessage((curr) => (curr === msg ? null : curr)), 4000);
  }, []);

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
    if (next === 'admin' && authUid && !isAdminLoggedIn) {
      void verifyAdminAccess().then((allowed) => {
        if (allowed) {
          setIsAdminLoggedIn(true);
          setLoginError('');
        } else if (verifiedUser) {
          setLoginError('Your signed-in Google account is not authorized for admin access.');
        }
      });
    }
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

  // Initialize Firebase and track active auth UID / roles cleanly
  useEffect(() => {
    let active = true;
    let unsubAuth: (() => void) | null = null;

    initFirebase().then((result) => {
      if (!active) return;
      if (!result.ready) {
        setFirebaseNotice(result.error);
        return;
      }

      setFirebaseReady(true);
      const { auth } = getFirebaseServices();

      unsubAuth = onAuthStateChanged(auth, async (user) => {
        if (!active) return;
        setAuthUid(user?.uid ?? null);

        if (!user || user.isAnonymous || !user.emailVerified) {
          setVerifiedUser(null);
          setIsAdminLoggedIn(false);
          setAllBookings([]);
          setBookingsLoaded(false);
          setContactInfo(DEFAULT_CONTACT);
          didAutoSyncRef.current = false;
          return;
        }

        const isGoogleProvider = user.providerData.some((p) => p.providerId === 'google.com');
        if (isGoogleProvider) {
          const vUser: VerifiedUser = {
            uid: user.uid,
            email: user.email ?? '',
            displayName: user.displayName ?? '',
          };
          setVerifiedUser(vUser);
          setGuestEmail(vUser.email);
          if (vUser.displayName) {
            setGuestName((curr) => curr || vUser.displayName);
          }
        } else {
          setVerifiedUser(null);
        }

        const allowed = await verifyAdminAccess();
        if (!active) return;
        if (allowed) {
          setIsAdminLoggedIn(true);
          setLoginError('');
          setShowOpenInBrowserLink(false);
        } else {
          setIsAdminLoggedIn(false);
          if (viewRef.current === 'admin') {
            setLoginError('This account is not authorized for admin access.');
          }
        }
      });
    });

    return () => {
      active = false;
      unsubAuth?.();
    };
  }, []);

  // Public listeners keyed on authUid so signOut() -> signInAnonymously() cleanly re-subscribes without outage banners
  useEffect(() => {
    if (!firebaseReady || !authUid) return;
    const { db } = getFirebaseServices();
    const unsubs: Array<() => void> = [];
    setFirebaseNotice(null);

    const handleListenError = (label: string) => (err: Error) => {
      console.warn(`Firestore listener error (${label}):`, err.message);
      setFirebaseNotice('Some live calendar data could not be loaded right now. Please try refreshing.');
    };

    unsubs.push(
      onSnapshot(
        query(collection(db, 'availability')),
        (snapshot) => {
          const list: AvailabilityEntry[] = [];
          snapshot.forEach((d) => {
            const data = d.data();
            if (!data.startDate?.toDate || !data.endDate?.toDate) return;
            list.push({
              id: d.id,
              startDate: data.startDate.toDate(),
              endDate: data.endDate.toDate(),
              type: data.type ?? 'blocked',
            });
          });
          setAvailability(list);
          setAvailabilityLoaded(true);
        },
        handleListenError('availability')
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

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'publicKeys'),
        (snap) => {
          if (snap.exists() && typeof snap.data().stripe_publishable === 'string') {
            setStripeKey(snap.data().stripe_publishable);
          }
        },
        () => {
          // Optional doc before admin migrates legacy keys
        }
      )
    );

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseReady, authUid]);

  // Admin-only listeners: bookings PII, contactInfo, hostPrivate (houseRulesLink), adminKeys, and one-time legacy migrations
  useEffect(() => {
    if (!firebaseReady || !isAdminLoggedIn) {
      setGeminiApiKey('');
      return;
    }
    const { db } = getFirebaseServices();
    const unsubs: Array<() => void> = [];

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'contactInfo'),
        (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            setContactInfo((curr) => ({
              contactName: String(data.contactName ?? ''),
              zelleNumber: String(data.zelleNumber ?? ''),
              houseRulesLink: curr.houseRulesLink || String(data.houseRulesLink ?? ''),
            }));
          }
        },
        (err) => console.warn('Contact info listener error:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'hostPrivate'),
        (snap) => {
          if (snap.exists()) {
            setContactInfo((curr) => ({
              ...curr,
              houseRulesLink: String(snap.data().houseRulesLink ?? ''),
            }));
          }
        },
        () => {}
      )
    );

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
              createdByUid: typeof data.createdByUid === 'string' ? data.createdByUid : undefined,
              paymentNote: typeof data.paymentNote === 'string' ? data.paymentNote : undefined,
            });
          });
          setAllBookings(list.sort((a, b) => b.startDate.getTime() - a.startDate.getTime()));
          setBookingsLoaded(true);
        },
        (err) => console.warn('Admin bookings listener error:', err.message)
      )
    );

    unsubs.push(
      onSnapshot(
        doc(db, 'config', 'adminKeys'),
        (snap) => {
          if (snap.exists() && typeof snap.data().gemini === 'string') {
            setGeminiApiKey(snap.data().gemini);
          }
        },
        () => {}
      )
    );

    // One-time seamless migration for legacy config/keys and legacy config/contactInfo.houseRulesLink
    const migrateLegacyDocs = async () => {
      try {
        const [legacySnap, pubSnap, adminSnap, contactSnap, hostPrivSnap] = await Promise.all([
          getDoc(doc(db, 'config', 'keys')),
          getDoc(doc(db, 'config', 'publicKeys')),
          getDoc(doc(db, 'config', 'adminKeys')),
          getDoc(doc(db, 'config', 'contactInfo')),
          getDoc(doc(db, 'config', 'hostPrivate')),
        ]);

        if (legacySnap.exists()) {
          const legacy = legacySnap.data();
          if (typeof legacy.stripe_publishable === 'string' && legacy.stripe_publishable && !pubSnap.exists()) {
            await setDoc(doc(db, 'config', 'publicKeys'), { stripe_publishable: legacy.stripe_publishable });
            setStripeKey(legacy.stripe_publishable);
          }
          if (typeof legacy.gemini === 'string' && legacy.gemini && !adminSnap.exists()) {
            await setDoc(doc(db, 'config', 'adminKeys'), { gemini: legacy.gemini });
            setGeminiApiKey(legacy.gemini);
          }
        }

        if (contactSnap.exists()) {
          const cData = contactSnap.data();
          if ('houseRulesLink' in cData || 'propertyAddress' in cData) {
            const batch = writeBatch(db);
            if (!hostPrivSnap.exists() && typeof cData.houseRulesLink === 'string') {
              const safeUrl = cData.houseRulesLink.startsWith('https://') ? cData.houseRulesLink : '';
              batch.set(doc(db, 'config', 'hostPrivate'), { houseRulesLink: safeUrl });
            }
            batch.set(doc(db, 'config', 'contactInfo'), {
              contactName: String(cData.contactName ?? '').slice(0, 120),
              zelleNumber: String(cData.zelleNumber ?? '').slice(0, 60),
            });
            await batch.commit();
          }
        }
      } catch (err) {
        console.warn('Legacy doc migration skipped:', err);
      }
    };
    void migrateLegacyDocs();

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [firebaseReady, isAdminLoggedIn]);

  // Sync approved/blocked bookings -> PII-free public availability collection (skips unconfirmed 'pending' requests)
  const syncBookingsToAvailability = useCallback(
    async (silent = false) => {
      if (!firebaseReady || !isAdminLoggedIn) return;
      const { db } = getFirebaseServices();
      const publishedBookings = allBookings.filter((b) => b.type !== 'pending');
      const publishedById = new Map(publishedBookings.map((b) => [b.id, b]));
      const availById = new Map(availability.map((a) => [a.id, a]));

      const toUpsert = publishedBookings.filter((b) => {
        const existing = availById.get(b.id);
        if (!existing) return true;
        return (
          existing.type !== b.type ||
          startOfLocalDay(existing.startDate).getTime() !== startOfLocalDay(b.startDate).getTime() ||
          startOfLocalDay(existing.endDate).getTime() !== startOfLocalDay(b.endDate).getTime()
        );
      });
      const toDelete = availability.filter((a) => !publishedById.has(a.id));

      if (toUpsert.length === 0 && toDelete.length === 0) {
        if (!silent) showStatus('Public availability calendar is already in sync.');
        return;
      }

      const ops: Array<{ kind: 'set'; booking: Booking } | { kind: 'delete'; id: string }> = [
        ...toUpsert.map((booking) => ({ kind: 'set' as const, booking })),
        ...toDelete.map((entry) => ({ kind: 'delete' as const, id: entry.id })),
      ];

      for (let i = 0; i < ops.length; i += 400) {
        const batch = writeBatch(db);
        ops.slice(i, i + 400).forEach((op) => {
          if (op.kind === 'set') {
            batch.set(doc(db, 'availability', op.booking.id), {
              startDate: Timestamp.fromDate(startOfLocalDay(op.booking.startDate)),
              endDate: Timestamp.fromDate(startOfLocalDay(op.booking.endDate)),
              type: op.booking.type,
            });
          } else {
            batch.delete(doc(db, 'availability', op.id));
          }
        });
        await batch.commit();
      }
      showStatus(`Public calendar synced (${toUpsert.length} updated, ${toDelete.length} removed).`);
    },
    [firebaseReady, isAdminLoggedIn, allBookings, availability, showStatus]
  );

  useEffect(() => {
    if (!isAdminLoggedIn || !bookingsLoaded || !availabilityLoaded || didAutoSyncRef.current) return;
    didAutoSyncRef.current = true;
    void syncBookingsToAvailability(true);
  }, [isAdminLoggedIn, bookingsLoaded, availabilityLoaded, syncBookingsToAvailability]);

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

  // Handle Stripe Checkout return redirect — only show success modal after setDoc succeeds
  useEffect(() => {
    if (!firebaseReady || !verifiedUser) return;
    const params = new URLSearchParams(window.location.search);
    const result = params.get('stripe_payment');
    if (!result) return;

    const finalize = async () => {
      window.history.replaceState({}, document.title, window.location.pathname + window.location.hash);

      if (result === 'cancel') {
        sessionStorage.removeItem('pendingBooking');
        setPaymentErrorMessage(undefined);
        setPaymentStatus('cancel');
        setShowPaymentStatusModal(true);
        return;
      }

      if (result === 'success') {
        const stored = sessionStorage.getItem('pendingBooking');
        if (!stored) {
          setPaymentErrorMessage(
            'Your payment returned, but your booking details were cleared from this tab. Please contact the host with your Stripe receipt.'
          );
          setPaymentStatus('error');
          setShowPaymentStatusModal(true);
          return;
        }
        try {
          const bookingData = JSON.parse(stored);
          const { db } = getFirebaseServices();
          const bookingRef = doc(db, 'bookings', verifiedUser.uid);
          const sDate = Timestamp.fromDate(startOfLocalDay(new Date(bookingData.startDate)));
          const eDate = Timestamp.fromDate(startOfLocalDay(new Date(bookingData.endDate)));

          await setDoc(bookingRef, {
            guestName: String(bookingData.guestName ?? verifiedUser.displayName ?? 'Guest').slice(0, 120),
            guestPhone: String(bookingData.guestPhone ?? '').slice(0, 40),
            guestEmail: verifiedUser.email.slice(0, 200),
            startDate: sDate,
            endDate: eDate,
            totalPrice: Math.max(1, Number(bookingData.totalPrice ?? 0)),
            type: 'pending',
            createdByUid: verifiedUser.uid,
          });
          sessionStorage.removeItem('pendingBooking');
          setGuestName(String(bookingData.guestName ?? ''));
          setPaymentErrorMessage(undefined);
          setPaymentStatus('success');
          setShowPaymentStatusModal(true);
        } catch (err) {
          console.error('Failed to record booking after Stripe redirect:', err);
          setPaymentErrorMessage(
            'Your payment went through, but we could not automatically save your booking request. Please contact the host with your Stripe receipt.'
          );
          setFormError(
            'Could not save your booking after payment. Please contact the host with your Stripe receipt.'
          );
          setPaymentStatus('error');
          setShowPaymentStatusModal(true);
        }
      }
    };

    void finalize();
  }, [firebaseReady, verifiedUser]);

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

  const handlePopupError = (err: unknown, setter: (msg: string) => void) => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code)
        : '';
    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request' ||
      code === 'auth/unauthorized-domain'
    ) {
      setShowOpenInBrowserLink(true);
      setter(
        code === 'auth/unauthorized-domain'
          ? 'This domain is not yet authorized for Google Sign-In.'
          : 'Google Sign-In popup was blocked or closed. Please allow popups or open this page in a browser tab.'
      );
      return true;
    }
    return false;
  };

  const ensureVerifiedGuest = async (): Promise<VerifiedUser | null> => {
    if (verifiedUser) return verifiedUser;
    try {
      const user = await signInWithGoogle();
      if (!user) return null;
      if (!user.emailVerified || !user.email) {
        setFormError('Please sign in with a verified Google email address.');
        return null;
      }
      const vUser: VerifiedUser = {
        uid: user.uid,
        email: user.email,
        displayName: user.displayName ?? '',
      };
      setVerifiedUser(vUser);
      setGuestEmail(vUser.email);
      if (vUser.displayName) {
        setGuestName((curr) => curr || vUser.displayName);
      }
      setShowOpenInBrowserLink(false);
      return vUser;
    } catch (err) {
      if (!handlePopupError(err, setFormError)) {
        setFormError('Google Sign-In failed. Please try again.');
      }
      return null;
    }
  };

  const validateGuestForm = (overrideEmail?: string): boolean => {
    const emailToCheck = (overrideEmail ?? verifiedUser?.email ?? guestEmail).trim();
    if (!guestName.trim() || !guestPhone.trim()) {
      setFormError('Please fill out your full name and phone number.');
      return false;
    }
    if (!isValidPhone(guestPhone.trim())) {
      setFormError('Please enter a valid phone number (at least 7 digits).');
      return false;
    }
    if (overrideEmail || verifiedUser || emailToCheck) {
      if (!isValidEmail(emailToCheck)) {
        setFormError('Please enter a valid email address.');
        return false;
      }
    }
    if (!startDate || !endDate || !isRangeAvailable(startDate, endDate, bookedDates)) {
      setFormError('Selected dates overlap an existing booking. Please choose a different range.');
      return false;
    }
    const today = startOfLocalDay(new Date());
    const daysAhead = diffLocalNights(today, startOfLocalDay(startDate));
    const stayNights = diffLocalNights(startDate, endDate);
    if (daysAhead > 540) {
      setFormError('Bookings can be requested up to 540 days in advance.');
      return false;
    }
    if (stayNights > 60) {
      setFormError('Stays requested online are limited to 60 nights. Contact the host for longer stays.');
      return false;
    }
    if (totalPrice < 1) {
      setFormError('Unable to calculate a valid stay total for the selected dates.');
      return false;
    }
    setFormError('');
    return true;
  };

  const handleRequestBooking = async () => {
    if (!validateGuestForm() || !startDate || !endDate) return;
    setIsSubmittingZelle(true);
    try {
      const vUser = await ensureVerifiedGuest();
      if (!vUser) return;

      const { db } = getFirebaseServices();
      const bookingRef = doc(db, 'bookings', vUser.uid);

      const existing = await getDoc(bookingRef);
      if (existing.exists()) {
        setFormError(
          'You already have a pending booking request awaiting confirmation. Please contact the host to modify your dates.'
        );
        return;
      }

      const sDate = Timestamp.fromDate(startOfLocalDay(startDate));
      const eDate = Timestamp.fromDate(startOfLocalDay(endDate));

      await setDoc(bookingRef, {
        startDate: sDate,
        endDate: eDate,
        guestName: guestName.trim().slice(0, 120),
        guestPhone: guestPhone.trim().slice(0, 40),
        guestEmail: vUser.email.slice(0, 200),
        totalPrice: Math.max(1, totalPrice),
        type: 'pending',
        createdByUid: vUser.uid,
      });

      // Fetch Zelle contact details now that bookings/{uid} exists
      try {
        const contactSnap = await getDoc(doc(db, 'config', 'contactInfo'));
        if (contactSnap.exists()) {
          const data = contactSnap.data();
          setContactInfo({
            contactName: String(data.contactName ?? 'Host'),
            zelleNumber: String(data.zelleNumber ?? ''),
            houseRulesLink: '',
          });
        }
      } catch (err) {
        console.warn('Could not load contact info after sign-in:', err);
      }

      setShowConfirmationModal(true);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        setFormError(
          'You may already have a pending booking request awaiting confirmation, or your inputs could not be verified. Please contact the host.'
        );
      } else {
        console.error('Booking request failed:', err);
        setFormError('Could not submit your booking request. Please try again.');
      }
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
      const vUser = await ensureVerifiedGuest();
      if (!vUser) {
        setIsRedirectingStripe(false);
        return;
      }

      const { db, functions } = getFirebaseServices();
      const existing = await getDoc(doc(db, 'bookings', vUser.uid));
      if (existing.exists()) {
        setFormError(
          'You already have a pending booking request awaiting confirmation. Please contact the host before submitting another payment.'
        );
        setIsRedirectingStripe(false);
        return;
      }

      const pendingBooking = {
        guestName: guestName.trim(),
        guestPhone: guestPhone.trim(),
        guestEmail: vUser.email,
        startDate: startOfLocalDay(startDate).toISOString(),
        endDate: startOfLocalDay(endDate).toISOString(),
        totalPrice,
      };
      sessionStorage.setItem('pendingBooking', JSON.stringify(pendingBooking));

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

  const handleGuestSignOut = async () => {
    const { auth } = getFirebaseServices();
    await signOut(auth);
    await signInAnonymously(auth).catch(() => {});
    setGuestEmail('');
  };

  const handleCloseModal = () => {
    const preserveForm = paymentStatus === 'error' || Boolean(formError);
    setShowConfirmationModal(false);
    setShowPaymentStatusModal(false);
    setPaymentStatus(null);
    setPaymentErrorMessage(undefined);
    if (!preserveForm) {
      setDateRange([null, null]);
      setGuestName('');
      setGuestPhone('');
      if (!verifiedUser) setGuestEmail('');
    }
  };

  const handleGoogleAdminLogin = async () => {
    setLoginError('');
    setShowOpenInBrowserLink(false);
    try {
      const user = await signInAdminWithGoogle();
      if (!user) return;
      const allowed = await verifyAdminAccess();
      if (!allowed) {
        setLoginError('This Google account is not authorized for admin access.');
        const { auth } = getFirebaseServices();
        await signOut(auth).catch(() => {});
        await signInAnonymously(auth).catch(() => {});
      }
    } catch (err) {
      if (!handlePopupError(err, setLoginError)) {
        setLoginError('Google Sign-In failed. Please try again.');
      }
    }
  };

  const handleAdminLogin = async (email: string, password: string) => {
    setLoginError('');
    setShowOpenInBrowserLink(false);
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
    const { auth, db } = getFirebaseServices();
    const uid = auth.currentUser?.uid ?? 'admin';
    const mapped =
      entry.type === 'paid'
        ? {
            guestName: entry.notes || 'Paid Booking',
            totalPrice: Number(entry.amount) || 0,
            type: 'confirmed' as const,
          }
        : entry.type === 'maintenance'
          ? { guestName: entry.notes || 'Maintenance', totalPrice: 0, type: 'maintenance' as const }
          : { guestName: entry.notes || 'Admin Blocked', totalPrice: 0, type: 'blocked' as const };

    const sDate = Timestamp.fromDate(startOfLocalDay(s));
    const eDate = Timestamp.fromDate(startOfLocalDay(e));
    const bookingRef = doc(collection(db, 'bookings'));
    const availRef = doc(db, 'availability', bookingRef.id);

    const batch = writeBatch(db);
    batch.set(bookingRef, {
      startDate: sDate,
      endDate: eDate,
      guestPhone: '-',
      guestEmail: '-',
      createdByUid: uid,
      ...mapped,
    });
    batch.set(availRef, {
      startDate: sDate,
      endDate: eDate,
      type: mapped.type,
    });
    await batch.commit();
    showStatus('Calendar entry added.');
  };

  const buildNormalizedBookingDoc = (
    target: Booking,
    overrides: Partial<{ type: BookingType; totalPrice: number }> = {}
  ) => {
    const startDay = startOfLocalDay(target.startDate);
    let endDay = startOfLocalDay(target.endDate);
    if (endDay.getTime() <= startDay.getTime()) {
      endDay = new Date(startDay);
      endDay.setDate(endDay.getDate() + 1);
    }
    const payload: Record<string, unknown> = {
      startDate: Timestamp.fromDate(startDay),
      endDate: Timestamp.fromDate(endDay),
      guestName: (target.guestName.trim() || 'Guest').slice(0, 120),
      guestPhone: (target.guestPhone.trim() || '-').slice(0, 40),
      guestEmail: (target.guestEmail.trim() || '-').slice(0, 200),
      totalPrice: Math.max(0, Math.min(100000, Number(overrides.totalPrice ?? target.totalPrice) || 0)),
      type: overrides.type ?? target.type,
    };
    if (target.createdByUid) {
      payload.createdByUid = target.createdByUid;
    }
    if (typeof target.paymentNote === 'string') {
      payload.paymentNote = target.paymentNote.slice(0, 300);
    }
    return {
      payload,
      sDate: payload.startDate as Timestamp,
      eDate: payload.endDate as Timestamp,
    };
  };

  const handleConfirmBooking = async (id: string): Promise<boolean> => {
    try {
      const { db } = getFirebaseServices();
      let target = allBookings.find((b) => b.id === id);
      if (!target) {
        const snap = await getDoc(doc(db, 'bookings', id));
        if (!snap.exists()) {
          showStatus('Booking entry not found.');
          return false;
        }
        const d = snap.data();
        target = {
          id: snap.id,
          startDate: d.startDate.toDate(),
          endDate: d.endDate.toDate(),
          guestName: String(d.guestName ?? ''),
          guestPhone: String(d.guestPhone ?? ''),
          guestEmail: String(d.guestEmail ?? ''),
          totalPrice: Number(d.totalPrice ?? 0),
          type: d.type ?? 'pending',
          createdByUid: typeof d.createdByUid === 'string' ? d.createdByUid : undefined,
          paymentNote: typeof d.paymentNote === 'string' ? d.paymentNote : undefined,
        };
      }

      const { payload, sDate, eDate } = buildNormalizedBookingDoc(target, { type: 'confirmed' });
      const batch = writeBatch(db);

      if (target.createdByUid && id === target.createdByUid) {
        const newBookingRef = doc(collection(db, 'bookings'));
        const newAvailRef = doc(db, 'availability', newBookingRef.id);
        batch.set(newBookingRef, payload);
        batch.set(newAvailRef, {
          startDate: sDate,
          endDate: eDate,
          type: 'confirmed',
        });
        batch.delete(doc(db, 'bookings', id));
      } else {
        batch.set(doc(db, 'bookings', id), payload);
        batch.set(doc(db, 'availability', id), {
          startDate: sDate,
          endDate: eDate,
          type: 'confirmed',
        });
      }

      await batch.commit();
      showStatus('Booking confirmed and added to public calendar.');
      return true;
    } catch (err) {
      console.error('Confirm booking failed:', err);
      showStatus('Could not confirm booking. Please check your permissions and try again.');
      return false;
    }
  };

  const handleDeleteBooking = async (id: string) => {
    try {
      const { db } = getFirebaseServices();
      const batch = writeBatch(db);
      batch.delete(doc(db, 'bookings', id));
      batch.delete(doc(db, 'availability', id));
      await batch.commit();
      showStatus('Entry deleted.');
    } catch (err) {
      console.error('Delete booking failed:', err);
      showStatus('Could not delete entry. Please try again.');
    }
  };

  const handleUpdateBookingPrice = async (id: string, price: number) => {
    try {
      const { db } = getFirebaseServices();
      let target = allBookings.find((b) => b.id === id);
      if (!target) {
        const snap = await getDoc(doc(db, 'bookings', id));
        if (!snap.exists()) {
          showStatus('Booking entry not found.');
          return;
        }
        const d = snap.data();
        target = {
          id: snap.id,
          startDate: d.startDate.toDate(),
          endDate: d.endDate.toDate(),
          guestName: String(d.guestName ?? ''),
          guestPhone: String(d.guestPhone ?? ''),
          guestEmail: String(d.guestEmail ?? ''),
          totalPrice: Number(d.totalPrice ?? 0),
          type: d.type ?? 'pending',
          createdByUid: typeof d.createdByUid === 'string' ? d.createdByUid : undefined,
          paymentNote: typeof d.paymentNote === 'string' ? d.paymentNote : undefined,
        };
      }
      const { payload } = buildNormalizedBookingDoc(target, { totalPrice: price });
      await setDoc(doc(db, 'bookings', id), payload);
      showStatus('Booking price updated.');
    } catch (err) {
      console.error('Update booking price failed:', err);
      showStatus('Could not update booking price. Please try again.');
    }
  };

  const handleSavePrices = async (next: Prices) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'prices'), {
      basePrice: Number(next.basePrice) || 0,
      weekendPrice: Number(next.weekendPrice) || 0,
      holidayPrice: Number(next.holidayPrice) || 0,
    });
    showStatus('Nightly pricing saved.');
  };

  const handleSaveDiscounts = async (next: DiscountTier[]) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'discounts'), {
      tiers: next.slice(0, 20).map((t) => ({
        nights: Math.max(1, Math.min(365, Math.round(Number(t.nights) || 1))),
        percentage: Math.max(0, Math.min(100, Number(t.percentage) || 0)),
      })),
    });
    showStatus('Discount tiers saved.');
  };

  const handleSaveMarketRates = async (next: MarketRates) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'marketRates'), {
      weekday: Number(next.weekday) || 0,
      weekend: Number(next.weekend) || 0,
      holiday: Number(next.holiday) || 0,
    });
    showStatus('Market rates saved.');
  };

  const handleSaveContactInfo = async (next: ContactInfo) => {
    const { db } = getFirebaseServices();
    const batch = writeBatch(db);
    batch.set(doc(db, 'config', 'contactInfo'), {
      contactName: String(next.contactName ?? '').slice(0, 120),
      zelleNumber: String(next.zelleNumber ?? '').slice(0, 60),
    });
    batch.set(doc(db, 'config', 'hostPrivate'), {
      houseRulesLink: String(next.houseRulesLink ?? '').slice(0, 2048),
    });
    await batch.commit();
    showStatus('Contact info & house rules saved.');
  };

  const handleDeleteHoliday = async (id: string) => {
    const { db } = getFirebaseServices();
    const batch = writeBatch(db);
    batch.delete(doc(db, 'holidays', id));
    await batch.commit();
    showStatus('Holiday deleted.');
  };

  const handleSaveGeminiKey = async (key: string) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'adminKeys'), { gemini: key.trim().slice(0, 300) });
    setGeminiApiKey(key.trim());
    setAiError(null);
    showStatus('Gemini API key saved (admin-only).');
  };

  const handleSaveStripeKey = async (key: string) => {
    const { db } = getFirebaseServices();
    await setDoc(doc(db, 'config', 'publicKeys'), { stripe_publishable: key.trim().slice(0, 300) });
    setStripeKey(key.trim());
    showStatus('Stripe publishable key saved.');
  };

  const handleSuggestPrices = async (type: 'pricing' | 'comparables') => {
    if (!geminiApiKey) return;
    setIsSuggestingPrices(true);
    setAiError(null);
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
      const msg =
        err instanceof Error
          ? err.message
          : 'AI suggestion failed. Please check your Gemini API key.';
      setAiError(msg);
      showStatus('AI suggestion failed — see details in AI Pricing Assistant.');
    } finally {
      setIsSuggestingPrices(false);
    }
  };

  const handleExportCsv = () => {
    const headers = ['Guest Name', 'Email', 'Phone', 'Check-in', 'Check-out', 'Nights', 'Total Price', 'Status'];
    const rows = allBookings.map((b) =>
      [
        escapeCsvCell(b.guestName || ''),
        escapeCsvCell(b.guestEmail || ''),
        escapeCsvCell(b.guestPhone || ''),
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
        errorMessage={paymentErrorMessage}
      />

      {view === 'main' ? (
        <MainView
          dateRange={dateRange}
          onDateRangeChange={setDateRange}
          bookedDates={bookedDates}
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
          verifiedUserEmail={verifiedUser?.email ?? null}
          onGuestSignOut={handleGuestSignOut}
          showOpenInBrowserLink={showOpenInBrowserLink}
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
          holidays={holidays}
          marketRates={marketRates}
          weather={weather}
          weatherError={weatherError}
        />
      ) : (
        <AdminView
          isAdminLoggedIn={isAdminLoggedIn}
          onAdminLogin={handleAdminLogin}
          onGoogleAdminLogin={handleGoogleAdminLogin}
          onAdminLogout={handleAdminLogout}
          onSyncAvailability={() => syncBookingsToAvailability(false)}
          loginError={loginError}
          showOpenInBrowserLink={showOpenInBrowserLink}
          onBackToMain={() => navigateView('main')}
          allBookings={allBookings}
          filteredBookings={filteredBookings}
          bookedDates={bookedDates}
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
          aiError={aiError}
          onSuggestPrices={handleSuggestPrices}
          firebaseNotice={firebaseNotice}
          adminStatusMessage={adminStatusMessage}
        />
      )}
    </div>
  );
}
