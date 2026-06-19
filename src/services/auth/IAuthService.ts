import { User } from '@types';

export interface IAuthService {
    signIn(email: string, password: string): Promise<User>;
    signUp(email: string, password: string): Promise<User | null>;
    signInWithGoogle(): Promise<void>;
    signOut(): Promise<void>;
    getCurrentUser(): Promise<User | null>;
    onAuthStateChange(callback: (event: string, session: any) => void): { unsubscribe: () => void };
}
