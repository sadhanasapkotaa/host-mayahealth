import type { Member } from './member.schema.js';
export function todayInNepal() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}
export function memberProfile(member: Member & { _id?: unknown }) {
  const dob = member.dateOfBirth?.toISOString().slice(0, 10);
  let age: number | undefined;
  if (dob) {
    const [year, month, day] = dob.split('-').map(Number);
    const [nowYear, nowMonth, nowDay] = todayInNepal().split('-').map(Number);
    age =
      nowYear -
      year -
      (nowMonth < month || (nowMonth === month && nowDay < day) ? 1 : 0);
  }
  return {
    memberId: member._id ? String(member._id) : undefined,
    mayaId: member.mayaId,
    fullName: member.fullName,
    email: member.email ?? '',
    phoneNumber: member.phone_number,
    phone: member.phone ?? member.phone_number ?? '',
    dateOfBirth: dob ?? null,
    dob: dob ?? null,
    age: age ?? null,
    address: member.address ?? '',
    preferredLanguage: member.preferredLanguage,
    gender: member.gender,
    bloodGroup: member.bloodGroup,
    allergies: member.allergies ?? [],
    allergiesConfirmed: Boolean(member.allergiesConfirmedAt),
    avatarUrl: member.avatarUrl,
  };
}
