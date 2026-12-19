import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { CloudConfig } from '../types';
import { normalizeSupabaseUrl } from '../utils/eraHelpers';

export const ADMIN_EMAIL = 'jose.ignacio.arriagada1@gmail.com';

let cachedKey = '';
let cachedClient: SupabaseClient | null = null;

export function getSupabaseClient(config: CloudConfig): SupabaseClient {
  const url = normalizeSupabaseUrl(config.supabaseUrl);
  const key = config.supabaseAnonKey.trim();
  const cacheKey = `${url}|${key}`;
  if (!cachedClient || cachedKey !== cacheKey) {
    cachedKey = cacheKey;
    cachedClient = createClient(url, key);
  }
  return cachedClient;
}

export async function requestAdminSignIn(config: CloudConfig) {
  const supabase = getSupabaseClient(config);
  return supabase.auth.signInWithOtp({
    email: ADMIN_EMAIL,
    options: { emailRedirectTo: window.location.origin, shouldCreateUser: true },
  });
}

export async function signOutAdmin(config: CloudConfig) {
  const supabase = getSupabaseClient(config);
  return supabase.auth.signOut();
}

export async function readAdminSession(config: CloudConfig) {
  const supabase = getSupabaseClient(config);
  const { data } = await supabase.auth.getSession();
  return data.session?.user.email?.toLowerCase() === ADMIN_EMAIL;
}

export function watchAdminSession(
  config: CloudConfig,
  onChange: (isAdmin: boolean) => void,
) {
  const supabase = getSupabaseClient(config);
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    onChange(session?.user.email?.toLowerCase() === ADMIN_EMAIL);
  });
  return () => data.subscription.unsubscribe();
}
