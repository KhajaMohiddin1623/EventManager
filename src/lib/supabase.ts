import { createClient, type SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim();
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim();

function validateConfig(): { valid: boolean; error: string | null } {
  if (!supabaseUrl || !supabaseAnonKey) {
    return {
      valid: false,
      error:
        'Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY in .env.local.',
    };
  }
  if (
    supabaseUrl.includes('your-project-ref') ||
    supabaseAnonKey.includes('your-supabase-anon-key')
  ) {
    return {
      valid: false,
      error:
        'Replace placeholder values in .env.local with your actual Supabase URL and Key.',
    };
  }
  try {
    const parsed = new URL(supabaseUrl);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return {
        valid: false,
        error: `VITE_SUPABASE_URL must start with https:// (received "${supabaseUrl.slice(0, 20)}...").`,
      };
    }
  } catch {
    return {
      valid: false,
      error: `VITE_SUPABASE_URL is not a valid URL (received "${supabaseUrl.slice(0, 24)}..."). Expected format: https://your-project-ref.supabase.co`,
    };
  }
  return { valid: true, error: null };
}

const configCheck = validateConfig();

let client: SupabaseClient | null = null;
let initError: string | null = configCheck.error;

if (configCheck.valid && supabaseUrl && supabaseAnonKey) {
  try {
    client = createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  } catch (err) {
    initError = err instanceof Error ? err.message : 'Failed to initialize Supabase client.';
    client = null;
  }
}

export const isSupabaseConfigured = Boolean(client);
export const supabaseConfigError = initError;

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    throw new Error(
      initError ||
        'Supabase is not configured. Copy .env.example to .env.local and set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'
    );
  }
  return client;
}

export const supabase = client;

/**
 * Generates a clean business email slug from a staff member's name
 * (e.g., "Khaja Ali" -> "khajaali@moinevents.com").
 */
export function suggestBusinessEmail(fullName: string, domain = 'moinevents.com'): string {
  const slug = fullName
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 32);
  if (!slug) return '';
  return `${slug}@${domain}`;
}

/**
 * Provisions a new Supabase Auth login using a temporary non-persisting client
 * so the currently signed-in Owner session is NEVER overwritten.
 */
export async function createAuthUserWithoutReplacingSession(input: {
  email: string;
  password: string;
  fullName: string;
  phone: string;
  role: 'staff' | 'manager' | 'presenter';
}): Promise<string> {
  if (!configCheck.valid || !supabaseUrl || !supabaseAnonKey) {
    throw new Error(configCheck.error || 'Supabase is not configured.');
  }
  const tempClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      storageKey: 'moin-events-temp-provision',
    },
  });
  const { data, error } = await tempClient.auth.signUp({
    email: input.email.trim().toLowerCase(),
    password: input.password,
    options: {
      data: {
        full_name: input.fullName.trim(),
        phone: input.phone.trim(),
        role: input.role,
      },
    },
  });
  if (error) throw error;
  if (!data.user?.id) {
    throw new Error('Could not create auth account. Please check if the email is already in use.');
  }
  return data.user.id;
}
