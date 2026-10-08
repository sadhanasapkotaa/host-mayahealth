# Family connections

Family users are ordinary independent customer accounts. A connection only
shares display names, with a relationship label private to each participant.
It never grants health, account, wallet, delivery, support, or staff access.
Connections are pairwise; nobody can enumerate another user's family network.

## API

All endpoints require a customer session. Ownership comes from the JWT, never
from a body or query parameter.

- `GET /members/family`: accepted connections (`_id`, `fullName`, `relationship`).
  `_id` is the public connection generation ID, not another person's member ID.
- `GET /members/family/invitations`: caller's outgoing invitation statuses and unexpired
  incoming invitations to their verified phone. Outgoing numbers are masked;
  incoming responses contain the inviter's display name, not their private label.
- `POST /members/family/invitations`: `{ phone, relationship? }`. Works for both
  existing users and numbers that have not registered. No account is created.
- `POST /members/family/invitations/:id/resend`: retries invitation SMS.
- `POST /members/family/invitations/:id/accept`: `{ relationship? }`; only the
  verified recipient can explicitly accept.
- `POST /members/family/invitations/:id/decline`: recipient declines.
- `POST /members/family/invitations/:id/cancel`: inviter cancels.
- `PATCH /members/family/connections/:id`: `{ relationship? }`; updates only the
  caller's label. An empty label clears it.
- `DELETE /members/family/connections/:id`: either participant unlinks.

The retired `POST /members/family` and old `:id/resend-invite` return HTTP 410
for valid legacy payloads. Legacy inactive profiles and data remain intact;
they cannot log in and are never automatically claimed or merged.

## Persistence and delivery

`family_links` stores invitation and accepted-connection states outside accounts.
A canonical normalized phone pair is unique; the accepted member pair also has a
unique sparse index. One document owns acceptance/cancellation/unlinking, so
state changes are atomic on the existing standalone MongoDB deployment.

New invitation generations receive new public UUIDs. Stale invite and connection
IDs cannot accept or unlink a subsequent connection. Invitations expire after
seven days; incoming expired invites disappear, while senders see expired status.

The API waits for family indexes before serving requests. It does not modify or
migrate the `members` collection. Medical-record reads support existing owner IDs
stored as either strings or ObjectIds, restricted to the current owner; new
records use ObjectIds. No ownership transfer occurs.

Sparrow sends invitation SMS using the existing transport configuration. The
invite is persisted first. `queued` means provider acknowledgement, not confirmed
delivery; `failed` leaves the invitation available in the recipient's inbox.
Provider timeouts are not retried automatically. No SMS text, credentials, or
unmasked phone number is logged.

Send limits are atomic and persist beyond the invitation lifecycle: a 60-second
pair cooldown; five attempts per sender/recipient per UTC day; 20 per sender per
UTC day; ten per recipient phone per UTC day. Failed attempts count; later budget
failures may conservatively consume earlier reservations. A cancelled/recreated
invitation retains its pair cooldown.

## Deployment and verification

1. Deploy the new `/family-invite` web landing page with the API, shared types,
   and web/mobile family screens in the same release.
2. Set `FAMILY_INVITE_WEB_URL=https://<public-web-host>/family-invite` in production.
   Startup requires a valid HTTPS URL without credentials, query, or fragment.
   Local development defaults to `http://localhost:3000/family-invite`.
3. Keep existing `SPARROW_URL`, `SPARROW_TOKEN`, and `SPARROW_FROM` configuration.
   Check index creation and monitor `family_invite_send`, `family_invite`, and
   `family_invite_ops_alert` events for send failure or exhausted SMS credits.
4. Recipients follow normal phone OTP signup/login, then review invitations in
   Family. SMS links never accept automatically and disclose no public identity.

Run `LOCAL_FAMILY_TEST=1 pnpm --dir apps/api test -- --watchman=false --runInBand` with
local MongoDB listening on port 27017. The integration suite uses a uniquely named
synthetic database, cleans it up afterward, and mocks SMS. It covers lifecycle
races, stale IDs, private labels, quotas, normal account signup, legacy profiles,
and isolation of records, medications, vitals, rewards, tickets and delivery data
before acceptance, while connected, and after unlinking. Existing upload tests
verify that extraction request IDs cannot cross customer ownership boundaries.

Web family state remounts per authenticated account. Mobile queries use the
account's identity in their cache key, consume cancellation signals, and are
cleared by the existing login/logout flow. Personalized API responses and token
endpoints use `Cache-Control: private, no-store`. No family data is stored globally.
