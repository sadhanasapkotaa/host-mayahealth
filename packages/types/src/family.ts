export interface CreateFamilyMember {
  fullName: string;
  relationship: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
}

export interface FamilyMember {
  _id: string;
  mayaId: string;
  fullName: string;
  relationship?: string;
  email?: string;
  phone?: string;
  dateOfBirth?: string;
  familyStatus: "active" | "pending";
}
