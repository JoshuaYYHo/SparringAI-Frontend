import { supabase } from '@api/supabase';
import { IProfileService } from './IProfileService';

export class SupabaseProfileService implements IProfileService {
    async getProfileName(userId: string): Promise<string | null> {
        const { data, error } = await supabase
            .from('Profile')
            .select('name')
            .eq('user_id', userId)
            .single();

        if (error || !data) return null;
        return data.name;
    }
}
