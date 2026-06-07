import { createClient } from '@supabase/supabase-js';

const supabaseUrl = 'https://onltpfioiojtpgnbjhch.supabase.co';
const supabaseAnonKey = 'sb_publishable_PN7yFcRqrrMri0Qj6R2PTA_SfoyRwgH';

export const supabase = createClient(supabaseUrl, supabaseAnonKey);
