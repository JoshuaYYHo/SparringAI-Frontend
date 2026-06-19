import { useCallback, useState } from 'react';
import { useServices } from '@context/ServicesProvider';
import AsyncStorage from '@react-native-async-storage/async-storage';

const PROFILE_NAME_CACHE_KEY = '@profile_name_cache';

export function useProfile() {
    const { profile: profileService } = useServices();
    const [profileName, setProfileName] = useState<string>('');
    const [loading, setLoading] = useState(false);

    const fetchProfileName = useCallback(async (userId: string): Promise<string | null> => {
        setLoading(true);
        try {
            const cached = await AsyncStorage.getItem(PROFILE_NAME_CACHE_KEY);
            if (cached) {
                setProfileName(cached);
            }
            
            const name = await profileService.getProfileName(userId);
            if (name) {
                setProfileName(name);
                await AsyncStorage.setItem(PROFILE_NAME_CACHE_KEY, name);
            }
            return name;
        } catch (error) {
            console.warn('Failed to load profile:', error);
            return null;
        } finally {
            setLoading(false);
        }
    }, [profileService]);

    return {
        profileName,
        loading,
        fetchProfileName,
    };
}
