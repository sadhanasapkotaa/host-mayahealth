// Creates a missing .env from each app's .env.example. Never overwrites.
import { copyFileSync, existsSync, readdirSync } from "node:fs";
import { join } from "node:path";

const appsDir = new URL("../apps", import.meta.url).pathname;
for (const app of readdirSync(appsDir)) {
  const example = join(appsDir, app, ".env.example");
  const target = join(appsDir, app, ".env");
  if (!existsSync(example)) continue;
  if (existsSync(target)) {
    console.log(`skip   apps/${app}/.env (exists)`);
  } else {
    copyFileSync(example, target);
    console.log(`create apps/${app}/.env`);
  }
}
console.log(
  "\nNext: fill in the required values (JWT secrets in apps/api/.env, and",
  "\nEXPO_PUBLIC_API_BASE_URL in both mobile apps; see the README table).",
);
