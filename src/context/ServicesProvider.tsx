import React, { createContext, useContext, useMemo } from 'react';
import { IAuthService } from '@services/auth/IAuthService';
import { ISessionService } from '@services/session/ISessionService';
import { IProfileService } from '@services/profile/IProfileService';
import { SupabaseAuthService } from '@services/auth/SupabaseAuthService';
import { SupabaseSessionService } from '@services/session/SupabaseSessionService';
import { SupabaseProfileService } from '@services/profile/SupabaseProfileService';

interface ServicesContextType {
    auth: IAuthService;
    session: ISessionService;
    profile: IProfileService;
}

const ServicesContext = createContext<ServicesContextType | null>(null);

export const ServicesProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const services = useMemo(() => ({
        auth: new SupabaseAuthService(),
        session: new SupabaseSessionService(),
        profile: new SupabaseProfileService(),
    }), []);

    return (
        <ServicesContext.Provider value={services}>
            {children}
        </ServicesContext.Provider>
    );
};

export const useServices = () => {
    const ctx = useContext(ServicesContext);
    if (!ctx) throw new Error('useServices must be used within ServicesProvider');
    return ctx;
};
