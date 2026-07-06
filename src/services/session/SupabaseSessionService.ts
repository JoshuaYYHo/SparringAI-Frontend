import { supabase } from '@api/supabase';
import { ISessionService } from './ISessionService';
import { SparringSession } from '@types';
import { Platform, Dimensions } from 'react-native';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || "https://sparringai-backend.onrender.com";
const SPARRING_API_KEY = process.env.EXPO_PUBLIC_SPARRING_API_KEY;

interface VideoSessionDTO {
    video_id: number;
    user_id: string | null;
    title: string | null;
    created_at: string;
    json_dump: Record<string, unknown> | null;
    video_bucket_url: string | null;
    ai_analysis: string | null;
    Score: number | null;
    Improvement_Tips: Array<{ title: string; description: string }> | null;
}

export class SupabaseSessionService implements ISessionService {
    private mapVideoSession(dto: VideoSessionDTO): SparringSession {
        let score = 85;
        let bulletPoints: string[] | undefined = undefined;
        const aiAnalysis = dto.ai_analysis || '';

        // Extract Score
        if (dto.Score != null) {
            score = dto.Score;
        } else {
            const scoreMatch = aiAnalysis.match(/### Score \*\*You\*\*\s*(\d+)/i);
            if (scoreMatch && scoreMatch[1]) {
                score = parseInt(scoreMatch[1], 10);
            } else {
                const genericScoreMatch = aiAnalysis.match(/### Score[\s\S]*?(\d+)/i);
                if (genericScoreMatch && genericScoreMatch[1]) {
                    score = parseInt(genericScoreMatch[1], 10);
                }
            }
        }

        // Extract Improvement Tips
        const rawTips = dto.Improvement_Tips;
        if (Array.isArray(rawTips) && rawTips.length > 0) {
            bulletPoints = rawTips.map((tip: any) => {
                const title = tip?.title || '';
                const desc = tip?.description || '';
                return title ? `**${title}**: ${desc}` : desc;
            }).filter(Boolean);
        }

        // Fallback: parse bullet points from AI analysis text
        if (!bulletPoints) {
            const areasMatch = aiAnalysis.match(/### Areas for Improvement[\s\S]*?(?=###|$)/i);
            if (areasMatch) {
                const lines = areasMatch[0].split('\n');
                const bullets = lines
                    .filter(line => line.trim().startsWith('-') || line.trim().startsWith('*'))
                    .map(line => line.replace(/^[-*]\s*/, '').trim());
                if (bullets.length > 0) {
                    bulletPoints = bullets;
                }
            }
        }

        if (!bulletPoints && aiAnalysis) {
            bulletPoints = ['Review AI analysis for detailed feedback.'];
        }

        // Extract user circle from json_dump if present
        let userCircle: SparringSession['userCircle'] = undefined;
        if (dto.json_dump && typeof dto.json_dump === 'object') {
            const jd = dto.json_dump as any;
            if (jd.user_circle) {
                const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
                const INFO_BAR_H = 160;
                const VIDEO_H = SCREEN_H - INFO_BAR_H;

                const x1_norm = jd.user_circle.x1;
                const y1_norm = jd.user_circle.y1;
                const x2_norm = jd.user_circle.x2;
                const y2_norm = jd.user_circle.y2;
                
                const x1 = x1_norm * SCREEN_W;
                const y1 = y1_norm * VIDEO_H;
                const x2 = x2_norm * SCREEN_W;
                const y2 = y2_norm * VIDEO_H;
                
                const minX = Math.min(x1, x2);
                const maxX = Math.max(x1, x2);
                const minY = Math.min(y1, y2);
                const maxY = Math.max(y1, y2);
                
                const size = Math.max(maxX - minX, maxY - minY);
                const centerX = (minX + maxX) / 2;
                const centerY = (minY + maxY) / 2;
                
                userCircle = {
                    x: centerX,
                    y: centerY,
                    radius: size / 2
                };
            }
        }

        return {
            id: String(dto.video_id),
            title: dto.title || 'Sparring Session',
            date: dto.created_at || new Date().toISOString(),
            videoUri: dto.video_bucket_url || '',
            score,
            analysisText: aiAnalysis || undefined,
            bulletPoints,
            improvementTips: rawTips ?? undefined,
            jsonDump: dto.json_dump ?? undefined,
            userCircle,
        };
    }

    async getAllSessions(): Promise<SparringSession[]> {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            throw new Error(authError?.message ?? 'No authenticated user found');
        }

        const { data, error } = await supabase
            .from('Video')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

        if (error) {
            throw new Error(`Failed to fetch sessions: ${error.message}`);
        }

        const list = (data as VideoSessionDTO[]) ?? [];
        return list.map(v => this.mapVideoSession(v));
    }

    async getVideo(videoID: number): Promise<SparringSession | null> {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            throw new Error(authError?.message ?? 'No authenticated user found');
        }

        const { data, error } = await supabase
            .from('Video')
            .select('*')
            .eq('video_id', videoID)
            .eq('user_id', user.id)
            .single();

        if (error) {
            throw new Error(`Failed to fetch video: ${error.message}`);
        }

        if (!data) return null;
        return this.mapVideoSession(data as VideoSessionDTO);
    }

    async deleteVideo(videoID: number): Promise<boolean> {
        const { data: { user }, error: authError } = await supabase.auth.getUser();
        if (authError || !user) {
            throw new Error(authError?.message ?? 'No authenticated user found');
        }

        const { error } = await supabase
            .from('Video')
            .delete()
            .eq('video_id', videoID)
            .eq('user_id', user.id);

        if (error) {
            throw new Error(`Failed to delete video: ${error.message}`);
        }

        return true;
    }

    async uploadVideo(
        videoUri: string,
        onProgress?: (progress: number, stage: string) => void,
        title?: string,
        targetBox?: number[]
    ): Promise<SparringSession> {
        // 1. Ensure the user is authenticated
        const { data: { session }, error: sessionError } = await supabase.auth.getSession();
        if (sessionError || !session) {
            throw new Error("User must be authenticated to upload videos.");
        }

        const userId = session.user.id;
        const filename = videoUri.split('/').pop() || `video_${Date.now()}.mp4`;
        const ext = filename.split('.').pop() || 'mp4';
        const finalTitle = title && title.trim() !== '' ? title.trim() : filename;

        const fileObj = {
            uri: Platform.OS === 'android' ? videoUri : videoUri.replace('file://', ''),
            type: `video/${ext === 'mov' ? 'quicktime' : 'mp4'}`,
            name: filename,
        } as any;

        // 2. Prepare FormData for Render Backend Analysis
        const formData = new FormData();
        formData.append('video', fileObj);

        console.log(`Sending video to backend for AI analysis: ${BACKEND_URL}/video_upload`);
        onProgress?.(5, 'Uploading video...');

        // 3. Send video to Render backend using XMLHttpRequest for progress tracking
        const data: any = await new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();

            xhr.upload.addEventListener('progress', (event) => {
                if (event.lengthComputable) {
                    const uploadPercent = event.loaded / event.total;
                    const progress = 5 + uploadPercent * 50;
                    onProgress?.(Math.round(progress), 'Uploading video...');
                }
            });

            xhr.addEventListener('load', () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    try {
                        resolve(JSON.parse(xhr.responseText));
                    } catch {
                        reject(new Error('Invalid JSON response from backend'));
                    }
                } else {
                    reject(new Error(`Backend analysis failed: ${xhr.status} - ${xhr.responseText}`));
                }
            });

            xhr.addEventListener('error', () => reject(new Error('Network error during upload')));
            xhr.addEventListener('timeout', () => reject(new Error('Upload timed out')));

            let url = `${BACKEND_URL}/video_upload?confidence_threshold=0.7&user_id=${userId}`;
            if (targetBox && (targetBox.length === 4 || targetBox.length === 5)) {
                url += `&user_bbox=${targetBox.join(',')}`;
            }
            xhr.open('POST', url);
            xhr.setRequestHeader('x-api-key', SPARRING_API_KEY || '');
            xhr.setRequestHeader('Accept', 'application/json');
            xhr.timeout = 600000;
            xhr.send(formData);
        });

        onProgress?.(55, 'AI is analyzing your video...');
        const raw_analysis = data.raw_analysis || {};
        const ai_commentary = data.ai_commentary || "No commentary returned";

        console.log("Analysis complete. Uploading to Supabase Storage...");
        onProgress?.(70, 'Saving video to cloud...');

        // 4. Upload video to Supabase Storage
        const storagePath = `${userId}/${Date.now()}_${filename}`;
        const storageFormData = new FormData() as any;
        storageFormData.append('file', fileObj);

        const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL;
        const storageResponse = await fetch(`${supabaseUrl}/storage/v1/object/Videos/${storagePath}`, {
            method: 'POST',
            headers: {
                'apikey': process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
                'Authorization': `Bearer ${session.access_token}`,
            },
            body: storageFormData
        });

        if (!storageResponse.ok) {
            const storageErrorData = await storageResponse.text();
            throw new Error(`Storage upload failed: ${storageErrorData}`);
        }

        const publicUrl = `${supabaseUrl}/storage/v1/object/public/Videos/${storagePath}`;

        console.log(`Video uploaded to: ${publicUrl}`);
        onProgress?.(85, 'Creating session record...');

        // 5. Insert record into Video table
        const postgrestUrl = `${supabaseUrl}/rest/v1/Video`;
        
        const score = data.score ?? null;
        const opponentScore = data.opponent_score ?? null;
        const improvementTips = data.improvement_tips ?? null;

        const extendedAnalysis = {
            ...raw_analysis,
            user_circle: (targetBox && (targetBox.length === 4 || targetBox.length === 5)) ? {
                x1: targetBox[0],
                y1: targetBox[1],
                x2: targetBox[2],
                y2: targetBox[3],
                timestamp: targetBox[4] !== undefined ? targetBox[4] : 0.0
            } : null
        };

        const dbPayload: Record<string, any> = {
            user_id: userId,
            title: finalTitle,
            json_dump: extendedAnalysis,
            video_bucket_url: data.annotated_video_url || publicUrl,
            ai_analysis: ai_commentary,
        };

        if (score != null) dbPayload['Score'] = score;
        if (opponentScore != null) dbPayload['Opponent_Score'] = opponentScore;
        if (improvementTips != null) dbPayload['Improvement_Tips'] = improvementTips;

        const dbResponse = await fetch(postgrestUrl, {
            method: 'POST',
            headers: {
                'apikey': process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '',
                'Authorization': `Bearer ${session.access_token}`,
                'Content-Type': 'application/json',
                'Prefer': 'return=representation'
            },
            body: JSON.stringify(dbPayload)
        });

        if (!dbResponse.ok) {
            const dbErrorText = await dbResponse.text();
            throw new Error(`Failed to create database record: ${dbResponse.status} ${dbErrorText}`);
        }

        const videoRecordArray = await dbResponse.json();
        const videoRecord = videoRecordArray[0];

        if (!videoRecord) {
            throw new Error("Failed to return the inserted database record.");
        }

        onProgress?.(100, 'Done!');
        return this.mapVideoSession(videoRecord as VideoSessionDTO);
    }
}
