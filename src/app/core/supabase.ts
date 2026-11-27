import { createClient } from '@supabase/supabase-js';
import { environment } from '../../environments/environment';

/** Cliente único de Supabase para toda la app. */
export const supabase = createClient(environment.supabaseUrl, environment.supabaseKey);
