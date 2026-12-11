// import { randomBytes } from 'crypto';

// /* -------------------------------------------------------------------------- */
// /*  Maya ID                                                                   */
// /* -------------------------------------------------------------------------- */

// export function generateMayaId(): string {
//   const value = randomBytes(6).toString('hex').toUpperCase();

//   return `MAYA-${value}`;
// }

// /* -------------------------------------------------------------------------- */
// /*  Types                                                                     */
// /* -------------------------------------------------------------------------- */

// export interface OrgMembership {
//   orgId: string;
//   expiryDate: Date; // expiry date for THIS org
// }

// export interface ProxyMayaInput {
//   memberId: string;
//   phoneNumber: string;
//   joiningDate: Date;
//   orgs: OrgMembership[];
// }

// export interface ProxyMayaRecord {
//   memberId: string;
//   phoneNumber: string;
//   joiningDate: Date;
//   orgs: OrgMembership[];
//   mayaId: string;
//   createdAt: Date;
// }

// export type InsertResult =
//   | { status: 'inserted'; record: ProxyMayaRecord }
//   | { status: 'member_exists'; record: ProxyMayaRecord } // another request won the race
//   | { status: 'maya_id_collision' }; // mayaId already used by someone else

// /**
//  * Your persistence layer must implement this.
//  *
//  * `insertIfAbsent` MUST be atomic, backed by UNIQUE constraints on both
//  * `member_id` and `maya_id` (see the SQL example in the notes).
//  * That database constraint is what truly prevents duplicates across
//  * multiple servers / processes.
//  */
// export interface ProxyMayaStore {
//   findByMemberId(memberId: string): Promise<ProxyMayaRecord | null>;
//   insertIfAbsent(record: ProxyMayaRecord): Promise<InsertResult>;
// }

// /* -------------------------------------------------------------------------- */
// /*  Generate Proxy Maya ID                                                    */
// /* -------------------------------------------------------------------------- */

// // Layer 1: coalesces concurrent calls for the same member inside one process.
// const inFlight = new Map<string, Promise<ProxyMayaRecord>>();

// export function generateProxyMayaId(
//   input: ProxyMayaInput,
//   store: ProxyMayaStore,
//   maxAttempts = 5,
// ): Promise<ProxyMayaRecord> {
//   const clean = validateAndNormalize(input);

//   const pending = inFlight.get(clean.memberId);
//   if (pending) return pending;

//   const job = createOrFetch(clean, store, maxAttempts).finally(() => {
//     inFlight.delete(clean.memberId);
//   });

//   inFlight.set(clean.memberId, job);
//   return job;
// }

// async function createOrFetch(
//   input: ProxyMayaInput,
//   store: ProxyMayaStore,
//   maxAttempts: number,
// ): Promise<ProxyMayaRecord> {
//   // Idempotent: a member who already has a record gets the same record back.
//   const existing = await store.findByMemberId(input.memberId);
//   if (existing) return existing;

//   for (let attempt = 1; attempt <= maxAttempts; attempt++) {
//     const candidate: ProxyMayaRecord = {
//       ...input,
//       mayaId: generateMayaId(),
//       createdAt: new Date(),
//     };

//     // Layer 2: the atomic DB insert is the final authority.
//     const result = await store.insertIfAbsent(candidate);

//     switch (result.status) {
//       case 'inserted':
//       case 'member_exists': // lost a cross-process race -> use the winner's record
//         return result.record;
//       case 'maya_id_collision':
//         continue; // extremely rare; generate a fresh ID and retry
//     }
//   }

//   throw new Error(
//     `Could not generate a unique Maya ID for member ${input.memberId} after ${maxAttempts} attempts`,
//   );
// }

// /* -------------------------------------------------------------------------- */
// /*  Validation                                                                */
// /* -------------------------------------------------------------------------- */

// function validateAndNormalize(input: ProxyMayaInput): ProxyMayaInput {
//   const memberId = input.memberId?.trim();
//   if (!memberId) throw new Error('memberId is required');

//   const phoneNumber = input.phoneNumber?.replace(/[\s\-()]/g, '');
//   if (!phoneNumber || !/^\+?[1-9]\d{6,14}$/.test(phoneNumber)) {
//     throw new Error('phoneNumber is invalid');
//   }

//   if (!isValidDate(input.joiningDate)) throw new Error('joiningDate is invalid');

//   // De-duplicate orgs by id, keeping the latest expiry for each.
//   const byOrg = new Map<string, OrgMembership>();
//   for (const org of input.orgs ?? []) {
//     const orgId = org.orgId?.trim();
//     if (!orgId) throw new Error('Every org needs an orgId');
//     if (!isValidDate(org.expiryDate)) {
//       throw new Error(`Invalid expiryDate for org ${orgId}`);
//     }
//     if (org.expiryDate < input.joiningDate) {
//       throw new Error(`Org ${orgId} expires before the joining date`);
//     }
//     const prev = byOrg.get(orgId);
//     if (!prev || org.expiryDate > prev.expiryDate) {
//       byOrg.set(orgId, { orgId, expiryDate: org.expiryDate });
//     }
//   }

//   return {
//     memberId,
//     phoneNumber,
//     joiningDate: input.joiningDate,
//     orgs: [...byOrg.values()],
//   };
// }

// function isValidDate(d: unknown): d is Date {
//   return d instanceof Date && !Number.isNaN(d.getTime());
// }

// /* -------------------------------------------------------------------------- */
// /*  In-memory store (for tests / local dev only)                              */
// /* -------------------------------------------------------------------------- */

// export class InMemoryProxyMayaStore implements ProxyMayaStore {
//   private byMember = new Map<string, ProxyMayaRecord>();
//   private mayaIds = new Set<string>();

//   async findByMemberId(memberId: string) {
//     return this.byMember.get(memberId) ?? null;
//   }

//   // No `await` between check and write, so this is atomic in a single Node process.
//   async insertIfAbsent(record: ProxyMayaRecord): Promise<InsertResult> {
//     const existing = this.byMember.get(record.memberId);
//     if (existing) return { status: 'member_exists', record: existing };
//     if (this.mayaIds.has(record.mayaId)) return { status: 'maya_id_collision' };

//     this.byMember.set(record.memberId, record);
//     this.mayaIds.add(record.mayaId);
//     return { status: 'inserted', record };
//   }
// }

// /* -------------------------------------------------------------------------- */
// /*  Usage                                                                     */
// /* -------------------------------------------------------------------------- */
// /*
// const store = new InMemoryProxyMayaStore();

// const record = await generateProxyMayaId(
//   {
//     memberId: 'MEM-1001',
//     phoneNumber: '+977 9812345678',
//     joiningDate: new Date('2026-01-15'),
//     orgs: [
//       { orgId: 'ORG-A', expiryDate: new Date('2027-01-15') },
//       { orgId: 'ORG-B', expiryDate: new Date('2026-12-31') },
//     ],
//   },
//   store,
// );

// // Concurrent calls for the same member all resolve to the SAME record:
// const [a, b] = await Promise.all([
//   generateProxyMayaId(input, store),
//   generateProxyMayaId(input, store),
// ]);
// // a.mayaId === b.mayaId
// */

// CREATE TABLE proxy_maya (
//   member_id    text PRIMARY KEY,
//   maya_id      text NOT NULL UNIQUE,
//   phone_number text NOT NULL,
//   joining_date timestamptz NOT NULL,
//   orgs         jsonb NOT NULL,
//   created_at   timestamptz NOT NULL DEFAULT now()
// );