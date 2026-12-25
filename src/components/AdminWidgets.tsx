import { useEffect, useState } from 'react';
import { Calendar, Plus, Save, TrendingUp, Users, Wallet, X } from 'lucide-react';
import type { Booking, ContactInfo, DiscountTier, MarketRates, Prices } from '../types/booking';

export function UpcomingBookingsWidget({ bookings }: { bookings: Booking[] }) {
  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
      <h4 className="text-base font-semibold mb-3 text-slate-800 flex items-center gap-2">
        <Calendar className="w-4 h-4 text-sky-600" aria-hidden="true" />
        Upcoming Stays
      </h4>
      <div className="space-y-2.5">
        {bookings.length > 0 ? (
          bookings.map((b) => (
            <div key={b.id} className="text-sm bg-white p-2.5 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-800">{b.guestName || 'Guest'}</p>
              <p className="text-xs text-slate-500 tabular-nums">
                {b.startDate.toLocaleDateString()} – {b.endDate.toLocaleDateString()}
              </p>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No upcoming confirmed bookings.</p>
        )}
      </div>
    </div>
  );
}

export function OccupancyRateWidget({
  rate,
}: {
  rate: { currentMonth: number; nextMonth: number; currentMonthName: string; nextMonthName: string };
}) {
  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
      <h4 className="text-base font-semibold mb-3 text-slate-800 flex items-center gap-2">
        <Users className="w-4 h-4 text-emerald-600" aria-hidden="true" />
        Occupancy Rate (Confirmed / Paid)
      </h4>
      <div className="space-y-3">
        <div>
          <div className="flex justify-between text-sm font-medium text-slate-600">
            <span>{rate.currentMonthName}</span>
            <span className="font-bold text-emerald-700 tabular-nums">{rate.currentMonth}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2.5 mt-1 overflow-hidden">
            <div className="bg-emerald-500 h-2.5 rounded-full transition-all" style={{ width: `${rate.currentMonth}%` }} />
          </div>
        </div>
        <div>
          <div className="flex justify-between text-sm font-medium text-slate-600">
            <span>{rate.nextMonthName}</span>
            <span className="font-bold text-sky-700 tabular-nums">{rate.nextMonth}%</span>
          </div>
          <div className="w-full bg-slate-200 rounded-full h-2.5 mt-1 overflow-hidden">
            <div className="bg-sky-500 h-2.5 rounded-full transition-all" style={{ width: `${rate.nextMonth}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function MonthlyRevenueWidget({ revenue }: { revenue: [string, number][] }) {
  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200">
      <h4 className="text-base font-semibold mb-3 text-slate-800 flex items-center gap-2">
        <TrendingUp className="w-4 h-4 text-amber-600" aria-hidden="true" />
        Monthly Revenue ({new Date().getFullYear()})
      </h4>
      <div className="space-y-2">
        {revenue.length > 0 ? (
          revenue.map(([month, amount]) => (
            <div key={month} className="flex justify-between items-center text-sm">
              <span className="font-medium text-slate-600">{month}</span>
              <span className="font-bold text-slate-800 bg-amber-100 px-2 py-0.5 rounded-md tabular-nums">
                ${amount.toLocaleString()}
              </span>
            </div>
          ))
        ) : (
          <p className="text-sm text-slate-500">No revenue data for this year yet.</p>
        )}
      </div>
    </div>
  );
}

export function PricingEditorWidget({
  prices,
  onSave,
}: {
  prices: Prices;
  onSave: (next: Prices) => Promise<void>;
}) {
  const [draft, setDraft] = useState<Prices>(prices);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(prices);
  }, [prices]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
      <h4 className="text-base font-semibold text-slate-800 flex items-center gap-2">
        <Wallet className="w-4 h-4 text-sky-600" aria-hidden="true" />
        Set Nightly Pricing
      </h4>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="basePrice" className="text-xs font-semibold text-slate-600">
            Weekday ($)
          </label>
          <input
            type="number"
            id="basePrice"
            value={draft.basePrice}
            onChange={(e) => setDraft({ ...draft, basePrice: Number(e.target.value) })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="weekendPrice" className="text-xs font-semibold text-slate-600">
            Weekend ($)
          </label>
          <input
            type="number"
            id="weekendPrice"
            value={draft.weekendPrice}
            onChange={(e) => setDraft({ ...draft, weekendPrice: Number(e.target.value) })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="holidayPrice" className="text-xs font-semibold text-slate-600">
            Holiday ($)
          </label>
          <input
            type="number"
            id="holidayPrice"
            value={draft.holidayPrice}
            onChange={(e) => setDraft({ ...draft, holidayPrice: Number(e.target.value) })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm tabular-nums"
          />
        </div>
      </div>
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg transition disabled:opacity-60"
      >
        <Save className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{saving ? 'Saving…' : 'Save Pricing'}</span>
      </button>
    </div>
  );
}

export function MarketRateWidget({
  rates,
  onSave,
}: {
  rates: MarketRates;
  onSave: (next: MarketRates) => Promise<void>;
}) {
  const [draft, setDraft] = useState<MarketRates>(rates);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(rates);
  }, [rates]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
      <div>
        <h4 className="text-base font-semibold text-slate-800">Comparable Market Rates</h4>
        <p className="text-xs text-slate-500 mt-0.5">
          Set typical market rates for similar Tahoe properties to show estimated savings.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div>
          <label htmlFor="marketWeekday" className="text-xs font-semibold text-slate-600">
            Weekday ($)
          </label>
          <input
            type="number"
            id="marketWeekday"
            value={draft.weekday}
            onChange={(e) => setDraft({ ...draft, weekday: Number(e.target.value) })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="marketWeekend" className="text-xs font-semibold text-slate-600">
            Weekend ($)
          </label>
          <input
            type="number"
            id="marketWeekend"
            value={draft.weekend}
            onChange={(e) => setDraft({ ...draft, weekend: Number(e.target.value) })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm tabular-nums"
          />
        </div>
        <div>
          <label htmlFor="marketHoliday" className="text-xs font-semibold text-slate-600">
            Holiday ($)
          </label>
          <input
            type="number"
            id="marketHoliday"
            value={draft.holiday}
            onChange={(e) => setDraft({ ...draft, holiday: Number(e.target.value) })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm tabular-nums"
          />
        </div>
      </div>
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg transition disabled:opacity-60"
      >
        <Save className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{saving ? 'Saving…' : 'Save Market Rates'}</span>
      </button>
    </div>
  );
}

export function DiscountTiersWidget({
  tiers,
  onSave,
}: {
  tiers: DiscountTier[];
  onSave: (next: DiscountTier[]) => Promise<void>;
}) {
  const [draft, setDraft] = useState<DiscountTier[]>(tiers);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(tiers);
  }, [tiers]);

  const updateTier = (index: number, field: keyof DiscountTier, value: number) => {
    setDraft((curr) => curr.map((t, i) => (i === index ? { ...t, [field]: value } : t)));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
      <h4 className="text-base font-semibold text-slate-800">Length of Stay Discounts</h4>
      <div className="space-y-2.5">
        {draft.map((tier, index) => (
          <div key={index} className="flex flex-wrap items-center gap-2 text-sm">
            <span className="text-slate-600">Stay</span>
            <input
              type="number"
              min={1}
              value={tier.nights}
              onChange={(e) => updateTier(index, 'nights', Number(e.target.value))}
              aria-label="Minimum nights"
              className="w-16 p-1.5 bg-white border border-slate-300 rounded-lg tabular-nums"
            />
            <span className="text-slate-600">+ nights, get</span>
            <input
              type="number"
              min={0}
              max={100}
              value={tier.percentage}
              onChange={(e) => updateTier(index, 'percentage', Number(e.target.value))}
              aria-label="Discount percentage"
              className="w-16 p-1.5 bg-white border border-slate-300 rounded-lg tabular-nums"
            />
            <span className="text-slate-600">% off</span>
            <button
              type="button"
              onClick={() => setDraft((curr) => curr.filter((_, i) => i !== index))}
              aria-label="Remove discount tier"
              className="text-rose-500 hover:text-rose-700 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => setDraft((curr) => [...curr, { nights: 3, percentage: 5 }])}
          className="inline-flex items-center gap-1 text-xs font-semibold bg-cyan-600 hover:bg-cyan-700 text-white px-3 py-1.5 rounded-lg transition"
        >
          <Plus className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Add Tier</span>
        </button>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg transition disabled:opacity-60"
        >
          <Save className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{saving ? 'Saving…' : 'Save Discounts'}</span>
        </button>
      </div>
    </div>
  );
}

export function ContactInfoWidget({
  contactInfo,
  onSave,
}: {
  contactInfo: ContactInfo;
  onSave: (next: ContactInfo) => Promise<void>;
}) {
  const [draft, setDraft] = useState<ContactInfo>(contactInfo);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(contactInfo);
  }, [contactInfo]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await onSave(draft);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 space-y-3">
      <h4 className="text-base font-semibold text-slate-800">Contact Info &amp; House Rules</h4>
      <div className="space-y-2.5">
        <div>
          <label htmlFor="contactName" className="text-xs font-semibold text-slate-600">
            Contact Name
          </label>
          <input
            type="text"
            id="contactName"
            value={draft.contactName}
            onChange={(e) => setDraft({ ...draft, contactName: e.target.value })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm"
          />
        </div>
        <div>
          <label htmlFor="zelleNumber" className="text-xs font-semibold text-slate-600">
            Zelle Phone Number
          </label>
          <input
            type="text"
            id="zelleNumber"
            value={draft.zelleNumber}
            onChange={(e) => setDraft({ ...draft, zelleNumber: e.target.value })}
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm"
          />
        </div>
        <div>
          <label htmlFor="houseRulesLink" className="text-xs font-semibold text-slate-600">
            House Rules Link (View-only recommended)
          </label>
          <input
            type="url"
            id="houseRulesLink"
            value={draft.houseRulesLink}
            onChange={(e) => setDraft({ ...draft, houseRulesLink: e.target.value })}
            placeholder="https://docs.google.com/document/d/.../view"
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm"
          />
        </div>
        <div>
          <label htmlFor="propertyAddress" className="text-xs font-semibold text-slate-600">
            Property Address (Optional)
          </label>
          <input
            type="text"
            id="propertyAddress"
            value={draft.propertyAddress ?? ''}
            onChange={(e) => setDraft({ ...draft, propertyAddress: e.target.value })}
            placeholder="South Lake Tahoe, CA 96150"
            className="w-full p-2 bg-white border border-slate-300 rounded-lg mt-1 text-sm"
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Stored in Firestore at runtime instead of being committed to the public GitHub repo.
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="inline-flex items-center gap-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-900 text-white px-3 py-1.5 rounded-lg transition disabled:opacity-60"
      >
        <Save className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{saving ? 'Saving…' : 'Save Contact Info'}</span>
      </button>
    </div>
  );
}
