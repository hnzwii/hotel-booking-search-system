import { createBrowserClient } from '@supabase/ssr'

const HOTEL_BOOKING_SUPABASE_URL = 'https://kgztnndlweyddmekvbde.supabase.co'

export function createClient() {
  return createBrowserClient(
    HOTEL_BOOKING_SUPABASE_URL,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  )
}
