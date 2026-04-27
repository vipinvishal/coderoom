import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = 'https://ksanxtdhgwjggyzaznzc.supabase.co';
const SUPABASE_KEY = 'sb_publishable_KM9bG4uKASJUFrgOz9yHNw_YVlh-9TF';

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);
