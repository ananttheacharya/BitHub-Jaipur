/**
 * BitHub – Prospero Frontend Configuration & Feature Flags
 */

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');
export const V2_API_BASE = (
  import.meta.env.VITE_V2_API_BASE_URL ||
  (import.meta.env.DEV ? '' : import.meta.env.VITE_API_BASE_URL || '')
).replace(/\/$/, '');

export const CLERK_PUBLISHABLE_KEY = (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || '').trim();
export const INSTITUTE_EMAIL_RE = /^[^@\s]+@bitmesra\.ac\.in$/i;

export const FEATURES = {
  auth: true,
  clubs: true,
  lostFound: true,
  rooms: true,
  faculty: true,
  gpa: true,
  labs: true,
  videos: true,
};
