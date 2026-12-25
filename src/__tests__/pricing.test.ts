import { describe, expect, it } from 'vitest';
import {
  addLocalDays,
  calculateStayTotal,
  canSelectAsCheckout,
  computeOccupancyRate,
  diffLocalNights,
  formatLocalDateKey,
  getAppliedDiscount,
  getPriceForDate,
  isHolidayOrLongWeekend,
  isNightBooked,
  isRangeAvailable,
} from '../lib/pricing';
import type { Holiday, Prices } from '../types/booking';

const prices: Prices = {
  basePrice: 200,
  weekendPrice: 250,
  holidayPrice: 300,
};

const discounts = [
  { nights: 7, percentage: 15 },
  { nights: 3, percentage: 5 },
];

describe('DST-safe date helpers', () => {
  it('computes exact nights across Spring Forward and Fall Back DST transitions', () => {
    // US Spring Forward 2026: Sun Mar 8
    expect(diffLocalNights(new Date(2026, 2, 7), new Date(2026, 2, 9))).toBe(2);
    // US Fall Back 2026: Sun Nov 1
    expect(diffLocalNights(new Date(2026, 9, 31), new Date(2026, 10, 2))).toBe(2);
  });

  it('adds calendar days without drifting across DST', () => {
    const start = new Date(2026, 2, 7);
    expect(formatLocalDateKey(addLocalDays(start, 2))).toBe('2026-03-09');
  });
});

describe('Pricing & holidays', () => {
  const mlkDay: Holiday[] = [{ id: 'mlk', name: 'MLK Day', date: new Date(2026, 0, 19) }]; // Monday

  it('prices weekday, weekend, and Monday-holiday premium nights accurately', () => {
    expect(getPriceForDate(new Date(2026, 0, 14), prices, mlkDay)).toBe(200); // Wed
    expect(getPriceForDate(new Date(2026, 0, 9), prices, mlkDay)).toBe(250); // Fri
    expect(isHolidayOrLongWeekend(new Date(2026, 0, 16), mlkDay)).toBe(true); // Fri before MLK
    expect(isHolidayOrLongWeekend(new Date(2026, 0, 17), mlkDay)).toBe(true); // Sat before MLK
    expect(isHolidayOrLongWeekend(new Date(2026, 0, 18), mlkDay)).toBe(true); // Sun before MLK
    expect(getPriceForDate(new Date(2026, 0, 18), prices, mlkDay)).toBe(300);
  });

  it('treats Christmas through New Years Day as holiday pricing', () => {
    expect(isHolidayOrLongWeekend(new Date(2026, 11, 23), [])).toBe(true);
    expect(isHolidayOrLongWeekend(new Date(2026, 11, 31), [])).toBe(true);
    expect(isHolidayOrLongWeekend(new Date(2027, 0, 1), [])).toBe(true);
    expect(isHolidayOrLongWeekend(new Date(2027, 0, 2), [])).toBe(false);
  });

  it('applies the highest eligible length-of-stay discount', () => {
    expect(getAppliedDiscount(new Date(2026, 4, 1), new Date(2026, 4, 3), discounts)).toBeNull();
    expect(getAppliedDiscount(new Date(2026, 4, 1), new Date(2026, 4, 4), discounts)?.percentage).toBe(5);
    expect(getAppliedDiscount(new Date(2026, 4, 1), new Date(2026, 4, 9), discounts)?.percentage).toBe(15);

    // Mon May 4 -> Thu May 7 (3 weekday nights = $600, 5% off = $570)
    expect(calculateStayTotal(new Date(2026, 4, 4), new Date(2026, 4, 7), prices, [], discounts)).toBe(570);
  });
});

describe('Same-day turnover & overlap protection', () => {
  const existing = [{ startDate: new Date(2026, 6, 10), endDate: new Date(2026, 6, 14) }];

  it('uses half-open intervals [checkIn, checkOut) for night occupancy', () => {
    expect(isNightBooked(new Date(2026, 6, 10), existing)).toBe(true);
    expect(isNightBooked(new Date(2026, 6, 13), existing)).toBe(true);
    expect(isNightBooked(new Date(2026, 6, 14), existing)).toBe(false);
  });

  it('allows same-day checkout on existing check-in and check-in on existing checkout', () => {
    expect(isRangeAvailable(new Date(2026, 6, 7), new Date(2026, 6, 10), existing)).toBe(true);
    expect(canSelectAsCheckout(new Date(2026, 6, 7), new Date(2026, 6, 10), existing)).toBe(true);
    expect(isRangeAvailable(new Date(2026, 6, 14), new Date(2026, 6, 16), existing)).toBe(true);
  });

  it('rejects overlapping date ranges', () => {
    expect(isRangeAvailable(new Date(2026, 6, 7), new Date(2026, 6, 11), existing)).toBe(false);
    expect(isRangeAvailable(new Date(2026, 6, 11), new Date(2026, 6, 13), existing)).toBe(false);
    expect(isRangeAvailable(new Date(2026, 6, 9), new Date(2026, 6, 15), existing)).toBe(false);
  });
});

describe('Deduplicated occupancy rate', () => {
  it('ignores non-revenue blocks/maintenance and avoids double-counting overlapping stays', () => {
    const bookings = [
      { startDate: new Date(2026, 5, 1), endDate: new Date(2026, 5, 11), type: 'confirmed' as const }, // 10 nights
      { startDate: new Date(2026, 5, 6), endDate: new Date(2026, 5, 16), type: 'paid' as const }, // adds 5 unique nights
      { startDate: new Date(2026, 5, 20), endDate: new Date(2026, 5, 30), type: 'blocked' as const }, // ignored
      { startDate: new Date(2026, 5, 18), endDate: new Date(2026, 5, 20), type: 'maintenance' as const }, // ignored
    ];
    const rate = computeOccupancyRate(bookings, new Date(2026, 5, 15)); // June has 30 days -> 15/30 = 50%
    expect(rate.currentMonth).toBe(50);
    expect(rate.nextMonth).toBe(0);
  });
});
