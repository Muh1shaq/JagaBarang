import { DataRepository } from '@/lib/repository/types';
import { localRepository } from '@/lib/repository/local';
import { supabaseRepository } from '@/lib/repository/supabase';
import { isSupabaseConfigured } from '@/lib/supabase';

export { MAX_HOUSEHOLD_MEMBERS } from '@/lib/ids';

/**
 * Repository aktif: Supabase jika NEXT_PUBLIC_SUPABASE_URL & NEXT_PUBLIC_SUPABASE_ANON_KEY terisi,
 * selain itu mode lokal (localStorage) yang langsung bisa dipakai.
 */
export const repository: DataRepository = isSupabaseConfigured
  ? supabaseRepository
  : localRepository;
