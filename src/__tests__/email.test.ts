import { describe, expect, it } from 'vitest';
import {
  buildConfirmationEmailDraft,
  buildGmailComposeUrl,
  buildMailtoUrl,
} from '../lib/email';
import type { Booking, ContactInfo } from '../types/booking';

const sampleBooking: Booking = {
  id: 'booking-123',
  startDate: new Date(2027, 0, 15),
  endDate: new Date(2027, 0, 18),
  guestName: 'Alex Guest',
  guestPhone: '555-0100',
  guestEmail: 'alex@example.com',
  totalPrice: 950,
  type: 'pending',
};

const baseContact: ContactInfo = {
  contactName: 'Host',
  zelleNumber: '555-0199',
  houseRulesLink: '',
};

describe('confirmation email helpers', () => {
  it('builds a draft without house rules link', () => {
    const draft = buildConfirmationEmailDraft(sampleBooking, baseContact, true);
    expect(draft.to).toBe('alex@example.com');
    expect(draft.guestName).toBe('Alex Guest');
    expect(draft.justConfirmed).toBe(true);
    expect(draft.subject).toBe('Your booking at Mehramat Nivaas is confirmed!');
    expect(draft.body).toContain('Hi Alex Guest,');
    expect(draft.body).not.toContain('house rules');
  });

  it('includes house rules link when configured', () => {
    const draft = buildConfirmationEmailDraft(sampleBooking, {
      ...baseContact,
      houseRulesLink: 'https://example.com/house-rules',
    });
    expect(draft.body).toContain('https://example.com/house-rules');
  });

  it('blanks out placeholder dash email', () => {
    const draft = buildConfirmationEmailDraft(
      { ...sampleBooking, guestEmail: '-' },
      baseContact
    );
    expect(draft.to).toBe('');
  });

  it('encodes Gmail compose URL properly', () => {
    const url = buildGmailComposeUrl({
      to: 'alex@example.com',
      subject: 'Your booking & stay!',
      body: 'Line 1\nLine 2',
    });
    expect(url).toContain('https://mail.google.com/mail/?view=cm&fs=1&');
    expect(url).toContain('to=alex%40example.com');
    expect(url).toContain('su=Your%20booking%20%26%20stay!');
    expect(url).toContain('body=Line%201%0ALine%202');
  });

  it('builds mailto URL preserving @ while stripping whitespace and query delimiters', () => {
    const url = buildMailtoUrl({
      to: ' alex@example.com?cc=bad&x=1 ',
      subject: 'Confirmed!',
      body: 'Hi there\nSee you soon',
    });
    expect(url).toBe(
      'mailto:alex@example.comcc=badx=1?subject=Confirmed!&body=Hi%20there%0ASee%20you%20soon'
    );
  });
});
