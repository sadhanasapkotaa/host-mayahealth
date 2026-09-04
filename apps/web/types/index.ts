export type Member = { memberId?: string; mayaId: string; fullName: string; email: string; preferredLanguage?: string; isActive?: boolean }
export type Session = { accessToken: string; refreshToken: string; member: Member }
export type ApiError = { message?: string | string[] }
export type ProfileUpdate = { fullName?: string; preferredLanguage?: string }

export type HealthActivityItem = {
  _id: string
  title: string
  type: string
  recordDate: string
}

export type HealthOverview = {
  records: number
  medicines: number
  allergies: number
  recentActivity: HealthActivityItem[]
}

export type HealthRecord = {
  _id: string
  title: string
  type: string
  recordDate: string
}
