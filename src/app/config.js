// Public settings for the live app. Every value here is safe to publish:
// the Supabase anon key only works through the row-level security rules in supabase/schema.sql,
// a Microsoft client ID is public by design, and a Stripe Payment Link is a public URL.
// Leave a value empty to turn that feature off; the app then falls back to what works without it.

export const CONFIG = {
  // Shared labs and accounts. Empty: everything is saved in this browser only.
  supabaseUrl: import.meta.env.VITE_SUPABASE_URL || '',
  supabaseAnonKey: import.meta.env.VITE_SUPABASE_ANON_KEY || '',

  // Microsoft 365 (OneDrive / SharePoint) read-only sign-in. Empty: the button explains it is not set up yet.
  msClientId: import.meta.env.VITE_MS_CLIENT_ID || '',

  // Stripe Payment Link for the founding lab pilot. Empty: the plan page offers an email instead.
  paymentLink: import.meta.env.VITE_PAYMENT_LINK || '',
  price: import.meta.env.VITE_PRICE || '$100',
  priceNote: 'Founding lab pilot: your lab on Rheo for the spring 2027 semester, with setup help from our team.',
  contactEmail: import.meta.env.VITE_CONTACT_EMAIL || '',
};

export const SHARED = !!(CONFIG.supabaseUrl && CONFIG.supabaseAnonKey);
