import type { Booking, ContactInfo } from '../types/booking';

export interface ConfirmationEmailDraft {
  to: string;
  subject: string;
  body: string;
  guestName: string;
  justConfirmed?: boolean;
}

export function buildConfirmationEmailDraft(
  booking: Booking,
  contactInfo: ContactInfo,
  justConfirmed = false
): ConfirmationEmailDraft {
  const rawEmail = (booking.guestEmail ?? '').trim();
  const to = rawEmail && rawEmail !== '-' ? rawEmail : '';
  const guestName = (booking.guestName ?? '').trim() || 'Guest';
  const subject = 'Your booking at Mehramat Nivaas is confirmed!';
  const rulesSection = contactInfo.houseRulesLink
    ? `\n\nHere is a link to the house rules for your reference:\n${contactInfo.houseRulesLink}`
    : '';
  const body = `Hi ${guestName},\n\nWe are so excited to host you at Mehramat Nivaas from ${booking.startDate.toLocaleDateString()} to ${booking.endDate.toLocaleDateString()}!${rulesSection}\n\nWe can't wait to welcome you!\n\nWarmly,\nThe Mehramat Nivaas Team`;

  return { to, subject, body, guestName, justConfirmed };
}

export function buildGmailComposeUrl(
  draft: Pick<ConfirmationEmailDraft, 'to' | 'subject' | 'body'>
): string {
  const to = draft.to.trim();
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(to)}&su=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}

export function buildMailtoUrl(
  draft: Pick<ConfirmationEmailDraft, 'to' | 'subject' | 'body'>
): string {
  const safeTo = draft.to.trim().replace(/[\s?&]/g, '');
  return `mailto:${safeTo}?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}
