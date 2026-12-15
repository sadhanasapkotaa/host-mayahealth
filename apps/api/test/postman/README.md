# Staff admin and organization tests

Run `pnpm --filter api test:postman:organizations` from the repository root with Node 22, workspace dependencies installed and MongoDB listening on `127.0.0.1:27017`. The runner builds the API, starts the staff and member modules on a free port, seeds a fresh database, runs Newman, then drops that database. It generates the staff password, OTP and signing keys for each run.

In **Midas Auth - Tests**, select **5. Staff admin and organizations** and run the entire folder in order. For a local API, run its existing `seed:local-organizations` command first with the same local MongoDB URI used by the API. Set these Postman environment values locally.

| Variable | Value |
| --- | --- |
| `base_url` | Local API origin, usually `http://127.0.0.1:3001` |
| `org_staff_password` | Password supplied to the seed as `LOCAL_ORG_STAFF_PASSWORD` |
| `org_test_otp` | Six-digit `LOCAL_TEST_OTP` configured on the local API with `USE_SMS=false` |

The login and OTP requests save each actor’s JWT in a run-local variable. The folder uses two named fixture organizations, ends its test memberships on success and can reuse the organizations on later runs. The local API’s OTP cooldown applies when repeating a run on the same database.

Edit `organizations.postman_collection.json` alongside API contract changes. The runner also checks every route in the staff-admin and organization controllers has a corresponding request. The GitHub Actions workflow runs the collection on API pull requests and pushes to `main`. After a passing run on `main`, it updates the managed folder in **Midas Auth - Tests**. Configure the repository Actions secret `POSTMAN_API_KEY` with a Postman account that can edit that collection. To publish locally, supply the same environment variable and run `node apps/api/test/postman/sync-organizations.mjs` from the repository root.
