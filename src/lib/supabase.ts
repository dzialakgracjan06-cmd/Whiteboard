import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://steagzfohqhwdoqkgvvd.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InN0ZWFnemZvaHFod2RvcWtndnZkIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcyODE5NDEsImV4cCI6MjExMjg1Nzk0MX0._rIAzplHB3e1iQyvK9Crg0ikg5hEOGOgrHy7p7_JazI';

// eventsPerSecond = limit wiadomości Broadcast wysyłanych z jednego klienta
export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
  realtime: { params: { eventsPerSecond: 30 } },
});