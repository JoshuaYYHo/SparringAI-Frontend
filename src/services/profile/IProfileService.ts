export interface IProfileService {
    getProfileName(userId: string): Promise<string | null>;
}
