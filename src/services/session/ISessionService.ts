import { SparringSession } from '@types';

export interface ISessionService {
    getAllSessions(): Promise<SparringSession[]>;
    getVideo(videoID: number): Promise<SparringSession | null>;
    deleteVideo(videoID: number): Promise<boolean>;
    uploadVideo(
        videoUri: string,
        onProgress?: (progress: number, stage: string) => void,
        title?: string,
        targetBox?: number[]
    ): Promise<SparringSession>;
}
