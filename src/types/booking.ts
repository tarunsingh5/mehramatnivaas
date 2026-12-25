export type BookingType = 'pending' | 'confirmed' | 'paid' | 'blocked' | 'maintenance';

export interface Booking {
  id: string;
  startDate: Date;
  endDate: Date;
  guestName: string;
  guestPhone: string;
  guestEmail: string;
  totalPrice: number;
  type: BookingType;
  createdByUid?: string;
  paymentNote?: string;
}

export interface AvailabilityEntry {
  id: string;
  startDate: Date;
  endDate: Date;
  type: BookingType;
}

export interface Prices {
  basePrice: number;
  weekendPrice: number;
  holidayPrice: number;
}

export interface DiscountTier {
  nights: number;
  percentage: number;
}

export interface MarketRates {
  weekday: number;
  weekend: number;
  holiday: number;
}

export interface ContactInfo {
  contactName: string;
  zelleNumber: string;
  houseRulesLink: string;
}

export interface Holiday {
  id: string;
  name: string;
  date: Date;
}

export interface WeatherPeriod {
  number: number;
  name: string;
  isDaytime: boolean;
  temperature: number;
  shortForecast: string;
}

export interface AiPricingSuggestion {
  basePrice: number;
  weekendPrice: number;
  holidayPrice: number;
}

export interface AiComparableSuggestion {
  weekday: number;
  weekend: number;
  holiday: number;
}

export interface AiPriceSuggestions {
  pricing: AiPricingSuggestion | null;
  comparables: AiComparableSuggestion | null;
}

export type DateRange = [Date | null, Date | null];
