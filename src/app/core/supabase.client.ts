import { InjectionToken, Provider } from '@angular/core';
import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

/** The app's single Supabase client. Only `core/` and `data/` may inject it. */
export const SUPABASE = new InjectionToken<SupabaseClient>('SUPABASE');

export function provideSupabase(): Provider {
  return {
    provide: SUPABASE,
    useFactory: () =>
      createClient(environment.supabaseUrl, environment.supabaseKey, {
        auth: {
          flowType: 'pkce',
          persistSession: true,
          storage: globalThis.localStorage,
          autoRefreshToken: true,
          // The /auth/callback route exchanges the code itself (AuthService.exchangeCode).
          detectSessionInUrl: false,
        },
      }),
  };
}
