export type Member = { memberId?: string; mayaId: string; fullName: string; email: string; preferredLanguage?: string; isActive?: boolean }
export type Session = { accessToken: string; refreshToken: string; member: Member }
export type ApiError = { message?: string | string[] }
export type ProfileUpdate = { fullName?: string; preferredLanguage?: string }
