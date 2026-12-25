import { useEffect } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';

interface PaymentStatusModalProps {
  show: boolean;
  onClose: () => void;
  status: 'success' | 'cancel' | null;
  guestName: string;
}

export function PaymentStatusModal({ show, onClose, status, guestName }: PaymentStatusModalProps) {
  useEffect(() => {
    if (!show) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [show, onClose]);

  if (!show || !status) return null;
  const isSuccess = status === 'success';

  return (
    <div
      className="fixed inset-0 bg-slate-950/60 backdrop-blur-sm flex justify-center items-center z-50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white p-6 sm:p-8 rounded-2xl shadow-2xl max-w-md w-full text-center">
        {isSuccess ? (
          <>
            <div className="mx-auto flex items-center justify-center h-14 w-14 rounded-full bg-emerald-100 mb-4">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" aria-hidden="true" />
            </div>
            <h2 id="payment-modal-title" className="text-2xl font-bold mb-2 text-slate-900">
              Payment Successful!
            </h2>
            <p className="mb-6 text-slate-600 text-sm">
              Thank you, <span className="font-semibold text-slate-900">{guestName || 'Guest'}</span>! Your booking is
              confirmed. We look forward to hosting you.
            </p>
          </>
        ) : (
          <>
            <div className="mx-auto flex items-center justify-center h-14 w-14 rounded-full bg-rose-100 mb-4">
              <XCircle className="h-8 w-8 text-rose-600" aria-hidden="true" />
            </div>
            <h2 id="payment-modal-title" className="text-2xl font-bold mb-2 text-slate-900">
              Payment Canceled
            </h2>
            <p className="mb-6 text-slate-600 text-sm">
              Your payment was canceled and no booking was created. Feel free to select your dates again whenever ready.
            </p>
          </>
        )}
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
