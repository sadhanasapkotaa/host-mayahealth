# Organization roster import

`OrganizationsModule` owns membership and invitations. The organization manager uses the existing web roster to paste identifiers or upload an `.xlsx` or `.csv` sheet. The browser extracts `maya_id` and `phone_number` columns and sends up to 500 rows. The server receives only the extracted values.

`OrganizationInvitationsController` authenticates requests with the member JWT guard. The service checks that the caller manages the active organization, then previews normalized matches. Confirming the import repeats the checks and applies valid rows. It can add an active primary account with a verified phone by its Maya ID. When both identifiers are supplied, they must identify the same account.

Phone-only rows create 30-day invitations in `organization_invitations`. A member signing in with the matching verified number sees the invitation in their web or app profile. Accepting binds the invitation to that account and creates the existing `organization_memberships` record. Unique indexes keep imports and acceptance safe to retry. Managers can revoke pending invitations.

Campaign grants continue through `CampaignGrantsService`. Recipient selection and issuance require a verified primary account and a matching earning audience. For a welcome grant, set a per-member limit of one and an earning deadline. Start another grant run before that deadline to include members who accepted after the first run. The existing campaign budget and per-member limit still apply.
