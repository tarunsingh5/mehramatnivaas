import { useMemo, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { calculateStayTotal } from '../lib/pricing';
import type { Booking, DiscountTier, Holiday, Prices } from '../types/booking';

interface BookingItemProps {
  booking: Booking;
  prices: Prices;
  holidays: Holiday[];
  discountRules: DiscountTier[];
  onConfirmAndEmail: (booking: Booking) => Promise<void>;
  onEmailGuest: (booking: Booking) => void;
  onDelete: (id: string) => Promise<void>;
  onUpdatePrice: (id: string, price: number) => Promise<void>;
}

export function BookingItem({
  booking,
  prices,
  holidays,
  discountRules,
  onConfirmAndEmail,
  onEmailGuest,
  onDelete,
  onUpdatePrice,
}: BookingItemProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [newPrice, setNewPrice] = useState(booking.totalPrice || 0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isConfirming, setIsConfirming] = useState(false);

  const expectedTotal = useMemo(() => {
    if (booking.type !== 'pending') return null;
    return calculateStayTotal(booking.startDate, booking.endDate, prices, holidays, discountRules);
  }, [booking.type, booking.startDate, booking.endDate, prices, holidays, discountRules]);

  const priceMismatch = expectedTotal !== null && Math.round(booking.totalPrice || 0) !== expectedTotal;

  const handleSave = async () => {
    await onUpdatePrice(booking.id, Math.max(0, Math.min(100000, Number(newPrice) || 0)));
    setIsEditing(false);
  };

  const handleConfirmClick = async () => {
    setIsConfirming(true);
    try {
      await onConfirmAndEmail(booking);
    } finally {
      setIsConfirming(false);
    }
  };

  const isMaintenance = booking.type === 'maintenance';
  const isBlocked = booking.type === 'blocked';
  const cardBg = isMaintenance ? 'bg-orange-50 border-orange-200' : 'bg-white border-slate-200';
  const badgeStyle = isMaintenance
    ? 'text-orange-700 bg-orange-100'
    : isBlocked
      ? 'text-rose-700 bg-rose-100'
      : booking.type === 'pending'
        ? 'text-amber-700 bg-amber-100'
        : 'text-sky-700 bg-sky-100';

  return (
    <div className={`${cardBg} p-4 rounded-xl shadow-sm border`}>
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0">
          <p className="font-bold text-slate-900 truncate">{booking.guestName || 'Untitled Entry'}</p>
          {!isMaintenance && !isBlocked && booking.guestEmail && booking.guestEmail !== '-' && (
            <a href={`mailto:${booking.guestEmail}`} className="text-xs text-sky-600 hover:underline block truncate">
              {booking.guestEmail}
            </a>
          )}
          {!isMaintenance && !isBlocked && booking.guestPhone && booking.guestPhone !== '-' && (
            <p className="text-xs text-slate-500">{booking.guestPhone}</p>
          )}
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            {booking.startDate.toLocaleDateString()} – {booking.endDate.toLocaleDateString()}
          </p>
        </div>
        <span className={`text-xs font-semibold capitalize px-2.5 py-0.5 rounded-full shrink-0 ${badgeStyle}`}>
          {booking.type}
        </span>
      </div>

      {!isBlocked && !isMaintenance && (
        <div className="space-y-1.5 mt-2.5">
          <div className="flex items-center gap-2">
            {isEditing ? (
              <>
                <input
                  type="number"
                  min={0}
                  max={100000}
                  value={newPrice}
                  onChange={(e) => setNewPrice(Number(e.target.value))}
                  className="w-24 p-1 border border-slate-300 rounded text-sm tabular-nums"
                />
                <button type="button" onClick={handleSave} className="text-xs font-semibold text-sky-600 hover:underline">
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setNewPrice(booking.totalPrice || 0);
                    setIsEditing(false);
                  }}
                  className="text-xs text-slate-400 hover:underline"
                >
                  Cancel
                </button>
              </>
            ) : (
              <>
                <p className="font-semibold text-emerald-700 text-sm tabular-nums">
                  ${(booking.totalPrice || 0).toLocaleString()}
                </p>
                <button type="button" onClick={() => setIsEditing(true)} className="text-xs text-slate-400 hover:text-slate-600 hover:underline">
                  Edit
                </button>
              </>
            )}
          </div>
          {priceMismatch && expectedTotal !== null && (
            <div className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 px-2 py-1 rounded-lg">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
              <span>Expected ${expectedTotal.toLocaleString()} based on current rates — verify before confirming.</span>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2 mt-3">
        {booking.type === 'pending' && (
          <button
            type="button"
            onClick={handleConfirmClick}
            disabled={isConfirming}
            className="text-xs font-semibold bg-emerald-600 text-white px-2.5 py-1.5 rounded-lg hover:bg-emerald-700 transition disabled:bg-emerald-400"
          >
            {isConfirming ? 'Confirming…' : 'Confirm & Email'}
          </button>
        )}
        {(booking.type === 'confirmed' || booking.type === 'paid') &&
          booking.guestEmail &&
          booking.guestEmail !== '-' && (
            <button
              type="button"
              onClick={() => onEmailGuest(booking)}
              className="text-xs font-semibold bg-sky-600 text-white px-2.5 py-1.5 rounded-lg hover:bg-sky-700 transition"
            >
              Email Guest
            </button>
          )}
        {confirmDelete ? (
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onDelete(booking.id)}
              className="text-xs font-semibold bg-rose-600 text-white px-2.5 py-1.5 rounded-lg hover:bg-rose-700 transition"
            >
              Confirm Delete
            </button>
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="text-xs text-slate-500 px-2 py-1 hover:underline"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="text-xs font-semibold bg-slate-200 text-slate-700 px-2.5 py-1.5 rounded-lg hover:bg-slate-300 transition"
          >
            Delete
          </button>
        )}
      </div>
    </div>
  );
}
