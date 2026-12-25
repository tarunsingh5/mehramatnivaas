import { useEffect } from 'react';
import { MessageSquare, X } from 'lucide-react';
import type { ContactInfo } from '../types/booking';

interface ConfirmationModalProps {
  show: boolean;
  onClose: () => void;
  guestName: string;
  startDate: Date | null;
  endDate: Date | null;
  totalPrice: number;
  contactInfo: ContactInfo;
}

export function ConfirmationModal({
  show,
  onClose,
  guestName,
  startDate,
  endDate,
  totalPrice,
  contactInfo,
}: ConfirmationModalProps) {
  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  if (!show || !startDate || !endDate) return null;

  const textMessageBody = encodeURIComponent(
    `Hi ${contactInfo.contactName}, I've just sent a Zelle payment of $${totalPrice} for my booking at Mehramat Nivaas from ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}. Thank you! - ${guestName}`
  );

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex justify-center items-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-2xl max-w-md w-full text-center relative">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close modal"
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 id="confirm-modal-title" className="text-2xl sm:text-3xl font-bold mb-2 text-slate-900">
          Request Submitted!
        </h2>
        <p className="mb-1 text-slate-600 text-sm">
          Thank you, <span className="font-semibold text-slate-900">{guestName}</span>!
        </p>
        <p className="mb-5 text-slate-600 text-sm">
          Your request has been received. Complete the two steps below to confirm your dates.
        </p>

        <div className="bg-sky-50 p-4 rounded-xl mb-4 text-left border border-sky-200">
          <p className="text-base font-semibold text-sky-900">1. Send Payment via Zelle</p>
          <p className="text-xs text-slate-600 mt-0.5">
            Your booking is confirmed upon receipt of payment to:
          </p>
          <p className="text-xl font-bold my-1 text-slate-900 tabular-nums">{contactInfo.zelleNumber || 'Contact host'}</p>
          <p className="text-sm text-slate-700">
            Total: <span className="font-extrabold text-sky-700 tabular-nums">${totalPrice.toLocaleString()}</span>
          </p>
        </div>

        <div className="bg-emerald-50 p-4 rounded-xl mb-5 text-left border border-emerald-200">
          <p className="text-base font-semibold text-emerald-900">2. Send Confirmation Text</p>
          <p className="text-xs text-slate-600 mt-0.5 mb-3">
            Send a text to <span className="font-semibold">{contactInfo.contactName}</span> at{' '}
            <span className="font-semibold">{contactInfo.zelleNumber}</span> once sent.
          </p>
          <a
            href={`sms:${contactInfo.zelleNumber}?&body=${textMessageBody}`}
            className="w-full inline-flex items-center justify-center gap-2 bg-emerald-600 text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-emerald-700 transition btn-shadow text-sm"
          >
            <MessageSquare className="w-4 h-4" aria-hidden="true" />
            <span>Open Messaging App</span>
          </a>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full bg-slate-700 text-white font-semibold py-2.5 px-4 rounded-xl hover:bg-slate-800 transition btn-shadow"
        >
          Close
        </button>
      </div>
    </div>
  );
}
