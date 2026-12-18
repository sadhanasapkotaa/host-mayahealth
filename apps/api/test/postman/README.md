# Staff admin and organization tests

| Phase | Postman test folder |
| --- | --- |
| 1 | [Staff admin and organizations](https://go.postman.co/workspace/418dc810-4b9b-4725-8c96-054fbb30b7cb/folder/60757174-e209bbdf-9d62-40ba-ae72-d8d3b8431a7e) |
| 2 | [Campaign authoring, audiences and offers](https://go.postman.co/workspace/418dc810-4b9b-4725-8c96-054fbb30b7cb/folder/60757174-cf39ed63-bd39-4cf6-b9d4-99eac8db27ab) |
| 3 | [Wallet, targeted grants and returns](https://go.postman.co/workspace/418dc810-4b9b-4725-8c96-054fbb30b7cb/folder/60757174-d7c9e71a-d340-4a4a-9ff8-6e35ba5df1d0) |
| 4 | [Purchase and visit settlement](https://go.postman.co/workspace/418dc810-4b9b-4725-8c96-054fbb30b7cb/folder/60757174-b1d1402c-7070-4fa3-8fa6-69fbe95dfca1) |
| 5 | [Voucher checkout and campaign links](https://go.postman.co/workspace/418dc810-4b9b-4725-8c96-054fbb30b7cb/folder/60757174-e97f7382-1103-4ef5-a09b-3c831eb7ec30) |

## Campaign integrations

In **Midas Auth - Tests**, select **Midas local** and run any campaign folder from its first request. Each folder logs in its own actors. Its tests save returned JWTs, member and pharmacy IDs, campaign versions and revisions, grant runs, orders, and returns to environment variables prefixed with `p2_`, `p3_`, `p4_`, or `p5_`. Individual **Send** requests can reuse those values. In Collection Runner, enable **Keep variable values** to reuse them after the run. Each folder can run independently. Repeating the same member login immediately can encounter the API's OTP cooldown.

| Folder | Main checks |
| --- | --- |
| Phase 2 – Campaign authoring, audiences and offers | Publisher permissions, version conflicts, visible and hidden offers, spend-band boundaries, scoped and unrestricted vouchers, membership changes and duplicate voucher codes |
| Phase 3 – Wallet, targeted grants and returns | Individual and bulk selection, budget and member limits, control-group exclusions, paused runs, wallet balances, pharmacy permissions, return retries and audit history |
| Phase 4 – Purchase and visit settlement | Both checkout paths, ordinary and promotional earnings, discounts, points tender, idempotency conflicts, partial and full returns, replay after pause and balance reconciliation |
| Phase 5 – Voucher checkout and campaign links | Shareable links, sign-in handoff, claim retries, claim and redemption audiences, quotes, direct and visit voucher usage, checkout retries and use limits |

The campaign fixture API listens on `127.0.0.1:3102`. It uses synthetic accounts and a disposable database on a loopback MongoDB replica set. Its public demo password and OTP work only with that fixture setup. To create the replica set on a fresh machine, run these commands with Docker available, waiting for MongoDB to accept connections before initializing it.

```sh
docker run --rm -d --name mayahealth-postman-campaigns-mongo -p 127.0.0.1:27018:27017 mongo:7 --replSet rs0 --bind_ip_all
docker exec mayahealth-postman-campaigns-mongo mongosh --quiet --eval 'rs.initiate()'
```

Once the replica-set member is primary, run `pnpm --filter api postman:campaigns:serve` for interactive Postman testing, or `pnpm --filter api test:postman:campaigns` for the self-contained Newman suite. Each invocation builds the API, seeds a separate database, and enables campaign publishing and the transactional wallet there. A normal shutdown drops that invocation's fixture database.

Edit the phase folders in `campaigns.mjs`. The existing GitHub workflow runs them against a transaction-capable MongoDB and syncs their definitions after the tests pass on `main`. To sync locally with a Postman edit key available in `POSTMAN_API_KEY`, run `node apps/api/test/postman/sync-organizations.mjs --campaigns`.

## Staff admin and organizations

Run `pnpm --filter api test:postman:organizations` from the repository root with Node 22, workspace dependencies installed and MongoDB listening on `127.0.0.1:27017`. The runner builds the API, starts the staff and member modules on a free port, seeds a fresh database, runs Newman, then drops that database. It generates the staff password, OTP and signing keys for each run.

In **Midas Auth - Tests**, select **5. Staff admin and organizations** and run the entire folder in order. For a local API, run its existing `seed:local-organizations` command first with the same local MongoDB URI used by the API. Set these Postman environment values locally.

| Variable | Value |
| --- | --- |
| `base_url` | Local API origin, usually `http://127.0.0.1:3001` |
| `org_staff_password` | Password supplied to the seed as `LOCAL_ORG_STAFF_PASSWORD` |
| `org_test_otp` | Six-digit `LOCAL_TEST_OTP` configured on the local API with `USE_SMS=false` |

The login and OTP requests save each actor’s JWT in a run-local variable. The folder uses two named fixture organizations, ends its test memberships on success and can reuse the organizations on later runs. The local API’s OTP cooldown applies when repeating a run on the same database.

Edit `organizations.postman_collection.json` alongside API contract changes. The runner also checks every route in the staff-admin and organization controllers has a corresponding request. The GitHub Actions workflow runs the collection on API pull requests and pushes to `main`. After a passing run on `main`, it updates the managed folder in **Midas Auth - Tests**. Configure the repository Actions secret `POSTMAN_API_KEY` with a Postman account that can edit that collection. To publish locally, supply the same environment variable and run `node apps/api/test/postman/sync-organizations.mjs` from the repository root.
