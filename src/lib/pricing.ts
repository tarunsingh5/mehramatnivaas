import type { Booking, DiscountTier, Holiday, MarketRates, Prices } from '../types/booking';

/**
 * Returns a new Date normalized to local midnight (00:00:00.000).
 */
export function startOfLocalDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

/**
 * Adds a whole number of calendar days in local time (DST-safe).
 */
export function addLocalDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
}

/**
 * Returns a YYYY-MM-DD key in local calendar time (DST-safe).
 */
export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Counts the exact number of local calendar nights between start and end (DST-safe).
 */
export function diffLocalNights(start: Date | null, end: Date | null): number {
  if (!start || !end) return 0;
  const s = Date.UTC(start.getFullYear(), start.getMonth(), start.getDate());
  const e = Date.UTC(end.getFullYear(), end.getMonth(), end.getDate());
  return Math.max(0, Math.round((e - s) / 86400000));
}

/**
 * Friday (5) and Saturday (6) nights are billed as weekend nights.
 */
export function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 5 || day === 6;
}

/**
 * Checks whether a calendar night falls on a holiday or premium long-weekend night (DST-safe).
 */
export function isHolidayOrLongWeekend(dateToCheck: Date, holidays: Holiday[]): boolean {
  const checkDay = startOfLocalDay(dateToCheck);
  const checkKey = formatLocalDateKey(checkDay);
  const month = checkDay.getMonth();
  const dayOfMonth = checkDay.getDate();

  // Christmas through New Year's Day
  if ((month === 11 && dayOfMonth >= 23) || (month === 0 && dayOfMonth === 1)) {
    return true;
  }

  const holidayKeySet = new Set(holidays.map((h) => formatLocalDateKey(startOfLocalDay(h.date))));

  for (const holiday of holidays) {
    const hDay = startOfLocalDay(holiday.date);
    const dow = hDay.getDay();

    if (dow === 1) {
      // Monday holiday -> preceding Fri, Sat, Sun nights are premium
      for (const offset of [-3, -2, -1]) {
        if (formatLocalDateKey(addLocalDays(hDay, offset)) === checkKey) return true;
      }
    } else if (dow === 4) {
      // Thursday holiday -> Thu, Fri, Sat nights are premium
      for (const offset of [0, 1, 2]) {
        if (formatLocalDateKey(addLocalDays(hDay, offset)) === checkKey) return true;
      }
    } else if (dow === 5) {
      // Friday holiday -> Thu, Fri, Sat nights are premium
      for (const offset of [-1, 0, 1]) {
        if (formatLocalDateKey(addLocalDays(hDay, offset)) === checkKey) return true;
      }
    } else if (dow === 2 || dow === 3) {
      // Mid-week holiday
      const nextDay = addLocalDays(hDay, 1);
      const isSingleDayEvent = !isWeekend(nextDay) && !holidayKeySet.has(formatLocalDateKey(nextDay));
      if (isSingleDayEvent) {
        if (
          formatLocalDateKey(addLocalDays(hDay, -1)) === checkKey ||
          formatLocalDateKey(hDay) === checkKey
        ) {
          return true;
        }
      } else if (formatLocalDateKey(hDay) === checkKey) {
        return true;
      }
    } else if (dow === 0 || dow === 6) {
      if (formatLocalDateKey(hDay) === checkKey) return true;
    }
  }

  return false;
}

export function getPriceForDate(date: Date, prices: Prices, holidays: Holiday[]): number {
  if (isHolidayOrLongWeekend(date, holidays)) return prices.holidayPrice;
  if (isWeekend(date)) return prices.weekendPrice;
  return prices.basePrice;
}

export function getMarketRateForDate(date: Date, marketRates: MarketRates, holidays: Holiday[]): number {
  if (isHolidayOrLongWeekend(date, holidays)) return marketRates.holiday;
  if (isWeekend(date)) return marketRates.weekend;
  return marketRates.weekday;
}

export function getAppliedDiscount(
  start: Date | null,
  end: Date | null,
  discountRules: DiscountTier[]
): DiscountTier | null {
  const nights = diffLocalNights(start, end);
  if (nights <= 0) return null;

  return (
    discountRules
      .filter((r) => r.nights > 0 && r.percentage > 0)
      .slice()
      .sort((a, b) => b.nights - a.nights)
      .find((rule) => nights >= rule.nights) ?? null
  );
}

export function calculateStayTotal(
  start: Date | null,
  end: Date | null,
  prices: Prices,
  holidays: Holiday[],
  discountRules: DiscountTier[]
): number {
  if (!start || !end) return 0;
  const s = startOfLocalDay(start);
  const e = startOfLocalDay(end);
  if (e <= s) return 0;

  let total = 0;
  let cursor = s;
  while (cursor < e) {
    total += getPriceForDate(cursor, prices, holidays);
    cursor = addLocalDays(cursor, 1);
  }

  const discount = getAppliedDiscount(s, e, discountRules);
  if (discount) {
    return Math.round(total * (1 - discount.percentage / 100));
  }
  return total;
}

export function calculateMarketTotal(
  start: Date | null,
  end: Date | null,
  marketRates: MarketRates,
  holidays: Holiday[]
): number {
  if (!start || !end) return 0;
  const s = startOfLocalDay(start);
  const e = startOfLocalDay(end);
  if (e <= s) return 0;

  let total = 0;
  let cursor = s;
  while (cursor < e) {
    total += getMarketRateForDate(cursor, marketRates, holidays);
    cursor = addLocalDays(cursor, 1);
  }
  return total;
}

/**
 * Returns true if the night starting on `date` is occupied by any booking interval [start, end).
 */
export function isNightBooked(date: Date, bookings: Pick<Booking, 'startDate' | 'endDate'>[]): boolean {
  const target = startOfLocalDay(date).getTime();
  for (const booking of bookings) {
    const bStart = startOfLocalDay(booking.startDate).getTime();
    const bEnd = startOfLocalDay(booking.endDate).getTime();
    if (target >= bStart && target < bEnd) return true;
  }
  return false;
}

/**
 * Same-day turnover-safe availability check using half-open intervals [start, end).
 * A checkout on an existing check-in day or check-in on an existing checkout day is allowed.
 */
export function isRangeAvailable(
  start: Date | null,
  end: Date | null,
  bookings: Pick<Booking, 'startDate' | 'endDate'>[]
): boolean {
  if (!start || !end) return false;
  const s = startOfLocalDay(start).getTime();
  const e = startOfLocalDay(end).getTime();
  if (e <= s) return false;

  for (const booking of bookings) {
    const bStart = startOfLocalDay(booking.startDate).getTime();
    const bEnd = startOfLocalDay(booking.endDate).getTime();
    if (s < bEnd && bStart < e) return false;
  }
  return true;
}

/**
 * Returns true if `date` can be chosen as the check-out date for a stay starting at `checkInDate`.
 * Allows same-day turnover onto a booked check-in date as long as all nights in [checkInDate, date) are free.
 */
export function canSelectAsCheckout(
  checkInDate: Date,
  candidateCheckout: Date,
  bookings: Pick<Booking, 'startDate' | 'endDate'>[]
): boolean {
  return isRangeAvailable(checkInDate, candidateCheckout, bookings);
}

/**
 * Computes deduplicated occupancy percentage for confirmed/paid bookings in the current and next month.
 */
export function computeOccupancyRate(
  bookings: Pick<Booking, 'startDate' | 'endDate' | 'type'>[],
  referenceDate: Date = new Date()
) {
  const currentYear = referenceDate.getFullYear();
  const currentMonth = referenceDate.getMonth();
  const nextMonthDate = new Date(currentYear, currentMonth + 1, 1);

  const revenueBookings = bookings.filter((b) => b.type === 'confirmed' || b.type === 'paid');

  const calcMonth = (year: number, month: number): number => {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const occupied = new Set<string>();
    const monthStart = new Date(year, month, 1);
    const monthEndExclusive = new Date(year, month + 1, 1);

    for (const booking of revenueBookings) {
      let cursor = startOfLocalDay(booking.startDate);
      const bEnd = startOfLocalDay(booking.endDate);
      if (cursor < monthStart) cursor = monthStart;
      const limit = bEnd < monthEndExclusive ? bEnd : monthEndExclusive;

      while (cursor < limit) {
        occupied.add(formatLocalDateKey(cursor));
        cursor = addLocalDays(cursor, 1);
      }
    }

    return Math.min(100, Math.round((occupied.size / daysInMonth) * 100));
  };

  return {
    currentMonth: calcMonth(currentYear, currentMonth),
    nextMonth: calcMonth(nextMonthDate.getFullYear(), nextMonthDate.getMonth()),
    currentMonthName: referenceDate.toLocaleString('default', { month: 'long' }),
    nextMonthName: nextMonthDate.toLocaleString('default', { month: 'long' }),
  };
}
