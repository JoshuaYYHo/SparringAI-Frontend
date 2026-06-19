import { useCallback, useState } from 'react';
import { useServices } from '@context/ServicesProvider';
import { useApp } from '@context/AppContext';
import { User } from '@types';

export function useAuth() {
    const { auth } = useServices();
    const { user, setUser } = useApp();
    const [loading, setLoading] = useState(false);

    const signIn = useCallback(async (email: string, password: string): Promise<User> => {
        setLoading(true);
        try {
            const loggedInUser = await auth.signIn(email, password);
            setUser(loggedInUser);
            return loggedInUser;
        } finally {
            setLoading(false);
        }
    }, [auth, setUser]);

    const signUp = useCallback(async (email: string, password: string): Promise<User | null> => {
        setLoading(true);
        try {
            const newUser = await auth.signUp(email, password);
            if (newUser) {
                setUser(newUser);
            }
            return newUser;
        } finally {
            setLoading(false);
        }
    }, [auth, setUser]);

    const signInWithGoogle = useCallback(async (): Promise<void> => {
        setLoading(true);
        try {
            await auth.signInWithGoogle();
        } finally {
            setLoading(false);
        }
    }, [auth]);

    const signOut = useCallback(async (): Promise<void> => {
        setLoading(true);
        try {
            await auth.signOut();
            setUser(null);
        } finally {
            setLoading(false);
        }
    }, [auth, setUser]);

    return {
        user,
        loading,
        signIn,
        signUp,
        signInWithGoogle,
        signOut,
        onAuthStateChange: auth.onAuthStateChange.bind(auth),
    };
}
