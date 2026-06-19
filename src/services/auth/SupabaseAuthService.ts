import { supabase } from '@api/supabase';
import { IAuthService } from './IAuthService';
import { User } from '@types';
import * as WebBrowser from 'expo-web-browser';
import * as QueryParams from 'expo-auth-session/build/QueryParams';

const REDIRECT_URL = 'sparring://google-auth';

export class SupabaseAuthService implements IAuthService {
    private mapUser(sbUser: any): User {
        return {
            id: sbUser.id,
            email: sbUser.email || '',
            name: sbUser.user_metadata?.full_name || sbUser.email?.split('@')[0] || 'User',
            plan: 'free',
            emailOptIn: true,
        };
    }

    async signIn(email: string, password: string): Promise<User> {
        const { data, error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (!data.user) throw new Error('Sign in failed: No user returned');
        return this.mapUser(data.user);
    }

    async signUp(email: string, password: string): Promise<User | null> {
        const { data, error } = await supabase.auth.signUp({ email, password });
        if (error) throw error;
        if (!data.user) return null;
        return this.mapUser(data.user);
    }

    private async createSessionFromUrl(url: string): Promise<void> {
        const { params, errorCode } = QueryParams.getQueryParams(url);
        if (errorCode) throw new Error(errorCode);

        const { access_token, refresh_token } = params;
        if (!access_token) return;

        const { error: sessionError } = await supabase.auth.setSession({
            access_token,
            refresh_token,
        });
        if (sessionError) throw sessionError;
    }

    async signInWithGoogle(): Promise<void> {
        const { data, error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: REDIRECT_URL,
                skipBrowserRedirect: true,
                queryParams: {
                    prompt: 'select_account',
                },
            },
        });

        if (error) throw error;

        if (data?.url) {
            const result = await WebBrowser.openAuthSessionAsync(
                data.url,
                REDIRECT_URL,
                { showInRecents: true },
            );

            if (result.type === 'success') {
                await this.createSessionFromUrl(result.url);
            }
        }
    }

    async signOut(): Promise<void> {
        const { error } = await supabase.auth.signOut();
        if (error) throw error;
    }

    async getCurrentUser(): Promise<User | null> {
        const { data: { user }, error } = await supabase.auth.getUser();
        if (error || !user) return null;
        return this.mapUser(user);
    }

    onAuthStateChange(callback: (event: string, session: any) => void): { unsubscribe: () => void } {
        const { data } = supabase.auth.onAuthStateChange(callback);
        return {
            unsubscribe: () => {
                data.subscription?.unsubscribe();
            }
        };
    }
}
