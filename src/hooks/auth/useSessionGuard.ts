import { useEffect, useState } from 'react';
import { useServices } from '@context/ServicesProvider';
import { useApp } from '@context/AppContext';

export function useSessionGuard(onSessionFound: () => void) {
    const { auth } = useServices();
    const { setUser } = useApp();
    const [checkingSession, setCheckingSession] = useState(true);

    useEffect(() => {
        let active = true;

        async function checkExistingSession() {
            try {
                const currentUser = await auth.getCurrentUser();
                if (currentUser && active) {
                    setUser(currentUser);
                    onSessionFound();
                    return;
                }
            } catch (error) {
                console.warn('Session check failed:', error);
            }

            if (active) setCheckingSession(false);
        }

        checkExistingSession();

        const authListener = auth.onAuthStateChange(
            async (event, session) => {
                if (session && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
                    const currentUser = await auth.getCurrentUser();
                    if (currentUser && active) {
                        setUser(currentUser);
                        onSessionFound();
                    }
                }
            }
        );

        return () => {
            active = false;
            authListener.unsubscribe();
        };
    }, [auth, setUser, onSessionFound]);

    return { checkingSession };
}
