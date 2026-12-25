import { useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { Booking, DateRange, Holiday, Prices } from '../types/booking';
import {
  canSelectAsCheckout,
  formatLocalDateKey,
  getPriceForDate,
  isHolidayOrLongWeekend,
  isNightBooked,
  isWeekend,
  startOfLocalDay,
} from '../lib/pricing';

interface BookingCalendarProps {
  selectedRange: DateRange;
  onDateRangeChange: (range: DateRange) => void;
  bookedDates: Pick<Booking, 'startDate' | 'endDate'>[];
  prices: Prices;
  specialDates: Holiday[];
  onOverlapNotice?: (message: string | null) => void;
}

export function BookingCalendar({
  selectedRange,
  onDateRangeChange,
  bookedDates,
  prices,
  specialDates: holidays,
  onOverlapNotice,
}: BookingCalendarProps) {
  const [viewDate, setViewDate] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [hoverDate, setHoverDate] = useState<Date | null>(null);
  const [startDate, endDate] = selectedRange;

  const today = startOfLocalDay(new Date());
  const startDay = startDate ? startOfLocalDay(startDate) : null;
  const endDay = endDate ? startOfLocalDay(endDate) : null;

  const handleDayClick = (clickedDate: Date) => {
    const isPast = clickedDate < today;
    if (isPast) return;

    const nightBooked = isNightBooked(clickedDate, bookedDates);

    // Starting a new selection
    if (!startDay || (startDay && endDay)) {
      if (nightBooked) return;
      onOverlapNotice?.(null);
      onDateRangeChange([clickedDate, null]);
      return;
    }

    // Picking a date before or equal to start restarts selection (if not booked)
    if (clickedDate <= startDay) {
      if (nightBooked) return;
      onOverlapNotice?.(null);
      onDateRangeChange([clickedDate, null]);
      return;
    }

    // Picking a checkout date (allows same-day turnover onto a booked check-in date)
    if (canSelectAsCheckout(startDay, clickedDate, bookedDates)) {
      onOverlapNotice?.(null);
      onDateRangeChange([startDay, clickedDate]);
    } else if (!nightBooked) {
      onOverlapNotice?.('That range overlaps an existing booking. Started a new check-in selection.');
      onDateRangeChange([clickedDate, null]);
    } else {
      onOverlapNotice?.('That range overlaps an existing booking. Please choose an earlier check-out date.');
    }
  };

  const monthName = viewDate.toLocaleString('default', { month: 'long' });
  const year = viewDate.getFullYear();
  const daysInMonth = new Date(year, viewDate.getMonth() + 1, 0).getDate();
  const firstDayOfMonth = new Date(year, viewDate.getMonth(), 1).getDay();

  const changeMonth = (offset: number) => {
    setViewDate((curr) => new Date(curr.getFullYear(), curr.getMonth() + offset, 1));
  };

  const effectivePreviewEnd =
    startDay && !endDay && hoverDate && hoverDate > startDay && canSelectAsCheckout(startDay, hoverDate, bookedDates)
      ? hoverDate
      : null;

  const cells: JSX.Element[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) {
    cells.push(<div key={`blank-${i}`} aria-hidden="true" />);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const currentDate = new Date(year, viewDate.getMonth(), day);
    const key = formatLocalDateKey(currentDate);
    const isPast = currentDate < today;
    const nightBooked = isNightBooked(currentDate, bookedDates);
    const validCheckoutTarget =
      Boolean(startDay && !endDay && currentDate > startDay && canSelectAsCheckout(startDay, currentDate, bookedDates));

    const isStart = Boolean(startDay && currentDate.getTime() === startDay.getTime());
    const isEnd = Boolean(endDay && currentDate.getTime() === endDay.getTime());
    const isSelectedMid = Boolean(startDay && endDay && currentDate > startDay && currentDate < endDay);
    const isHoverMid = Boolean(
      effectivePreviewEnd && startDay && currentDate > startDay && currentDate <= effectivePreviewEnd
    );

    const disabled = isPast || (nightBooked && !validCheckoutTarget);
    const price = getPriceForDate(currentDate, prices, holidays);
    const isHoliday = isHolidayOrLongWeekend(currentDate, holidays);
    const isWknd = isWeekend(currentDate);

    let styleClass = 'bg-emerald-50 border-emerald-200 text-emerald-900 hover:bg-emerald-100';
    if (isHoliday) {
      styleClass = 'bg-rose-50 border-rose-200 text-rose-900 hover:bg-rose-100';
    } else if (isWknd) {
      styleClass = 'bg-amber-50 border-amber-200 text-amber-900 hover:bg-amber-100';
    }

    if (isStart || isEnd) {
      styleClass = 'bg-sky-600 border-sky-700 text-white hover:bg-sky-700 shadow-sm';
    } else if (isSelectedMid) {
      styleClass = 'bg-sky-100 border-sky-300 text-sky-900';
    } else if (isHoverMid) {
      styleClass = 'bg-sky-50 border-sky-300 text-sky-900';
    } else if (nightBooked && validCheckoutTarget) {
      styleClass = 'bg-slate-100 border-sky-400 border-dashed text-slate-700 hover:bg-sky-50';
    } else if (nightBooked) {
      styleClass = 'bg-slate-200/80 border-slate-300 text-slate-400 line-through cursor-not-allowed';
    } else if (isPast) {
      styleClass = 'bg-slate-50 border-slate-200/70 text-slate-300 cursor-not-allowed';
    }

    const labelParts = [currentDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })];
    if (isPast) labelParts.push('past date');
    else if (nightBooked && validCheckoutTarget) labelParts.push('available for check-out');
    else if (nightBooked) labelParts.push('booked');
    else labelParts.push(`$${price} per night`);

    cells.push(
      <button
        key={key}
        type="button"
        disabled={disabled}
        onClick={() => handleDayClick(currentDate)}
        onMouseEnter={() => !disabled && setHoverDate(currentDate)}
        onMouseLeave={() => setHoverDate(null)}
        aria-label={labelParts.join(', ')}
        aria-pressed={isStart || isEnd}
        className={`h-14 sm:h-15 p-1 border rounded-lg flex flex-col items-center justify-center transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500 ${styleClass}`}
      >
        <span className="text-sm font-semibold tabular-nums leading-none">{day}</span>
        {!isPast && (!nightBooked || isEnd) && (
          <span className={`text-[10px] font-semibold mt-1 tabular-nums leading-none ${isStart || isEnd ? 'text-sky-100' : 'opacity-80'}`}>
            ${price}
          </span>
        )}
        {!isPast && nightBooked && validCheckoutTarget && !isEnd && (
          <span className="text-[9px] font-semibold text-sky-700 mt-1 leading-none">out</span>
        )}
      </button>
    );
  }

  return (
    <div className="w-full max-w-md bg-white p-4 sm:p-5 rounded-2xl shadow-md border border-slate-200">
      <div className="flex justify-between items-center mb-4">
        <button
          type="button"
          onClick={() => changeMonth(-1)}
          aria-label="Previous month"
          className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200 text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <div className="text-base sm:text-lg font-bold text-slate-800" aria-live="polite">
          {monthName} {year}
        </div>
        <button
          type="button"
          onClick={() => changeMonth(1)}
          aria-label="Next month"
          className="p-2 bg-slate-100 rounded-lg hover:bg-slate-200 text-slate-700 transition-colors focus:outline-none focus:ring-2 focus:ring-sky-500"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-center text-slate-500 mb-2">
        <div>Sun</div>
        <div>Mon</div>
        <div>Tue</div>
        <div>Wed</div>
        <div>Thu</div>
        <div>Fri</div>
        <div>Sat</div>
      </div>

      <div className="grid grid-cols-7 gap-1.5">{cells}</div>

      <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-emerald-100 border border-emerald-300" />
          Weekday
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-amber-100 border border-amber-300" />
          Weekend
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-rose-100 border border-rose-300" />
          Holiday
        </span>
        <span className="inline-flex items-center gap-1">
          <span className="w-2.5 h-2.5 rounded-sm bg-slate-200 border border-slate-300" />
          Booked
        </span>
      </div>
    </div>
  );
}
