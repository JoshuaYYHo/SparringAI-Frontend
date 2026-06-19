import { useCallback, useState } from 'react';
import { useServices } from '@context/ServicesProvider';
import { useApp } from '@context/AppContext';
import { SparringSession } from '@types';

export function useSessions() {
    const { session: sessionService } = useServices();
    const { addSession, setSessions, sessions } = useApp();
    const [loading, setLoading] = useState(false);

    const fetchSessions = useCallback(async (): Promise<SparringSession[]> => {
        setLoading(true);
        try {
            const list = await sessionService.getAllSessions();
            setSessions(list);
            return list;
        } finally {
            setLoading(false);
        }
    }, [sessionService, setSessions]);

    const deleteSession = useCallback(async (videoID: number): Promise<boolean> => {
        setLoading(true);
        try {
            const success = await sessionService.deleteVideo(videoID);
            if (success) {
                setSessions(sessions.filter(s => s.id !== String(videoID)));
            }
            return success;
        } finally {
            setLoading(false);
        }
    }, [sessionService, setSessions, sessions]);

    const uploadSession = useCallback(async (
        videoUri: string,
        onProgress?: (progress: number, stage: string) => void,
        title?: string,
        targetBox?: number[]
    ): Promise<SparringSession> => {
        setLoading(true);
        try {
            const result = await sessionService.uploadVideo(videoUri, onProgress, title, targetBox);
            addSession(result);
            return result;
        } finally {
            setLoading(false);
        }
    }, [sessionService, addSession]);

    return {
        sessions,
        loading,
        fetchSessions,
        deleteSession,
        uploadSession,
    };
}
