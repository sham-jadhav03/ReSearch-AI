// Create Compose-only credentials once. Re-running keeps the named volume usable.
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { parseEnv } from "node:util";

const mongoFile = new URL("./.env.mongo", import.meta.url);
const apiFile = new URL("../../backend/.env.compose", import.meta.url);
const secret = () => randomBytes(32).toString("hex");
const create = (file, data) => writeFileSync(file, data, { flag: "wx", mode: 0o600 });
const previous = existsSync(apiFile) ? readFileSync(apiFile, "utf8") : "";
const settings = parseEnv(previous);

if (!existsSync(mongoFile)) {
  if (settings.MONGO_URI) {
    throw new Error("Existing Compose database settings detected. Restore the matching infra/docker/.env.mongo before continuing.");
  }
  create(mongoFile, `MONGO_INITDB_ROOT_PASSWORD=${secret()}\nMONGO_APP_PASSWORD=${secret()}\n`);
}

const { MONGO_APP_PASSWORD: password } = parseEnv(readFileSync(mongoFile, "utf8"));
if (!password) throw new Error("Missing MONGO_APP_PASSWORD in infra/docker/.env.mongo");
const uri = `mongodb://research:${encodeURIComponent(password)}@mongo:27017/research_compose?replicaSet=rs0`;

if (!existsSync(apiFile)) {
  create(apiFile, `NODE_ENV=development
PORT=4000
SERVE_FRONTEND=false
TRUST_PROXY_HOPS=1
SERVER_URL=http://localhost:8080
CLIENT_URL=http://localhost:8080
GOOGLE_CALLBACK_URL=http://localhost:8080/api/auth/google/callback
JWT_SECRET=${secret()}
EMAIL_SECRET=${secret()}
MONGO_URI=${uri}
`);
} else if (/^MONGO_URI=[ \t]*$/m.test(previous) && !settings.MONGO_URI) {
  // Phase 0 reserved an empty URI. Preserve its private signing keys.
  writeFileSync(apiFile, previous.replace(/^MONGO_URI=[ \t]*$/m, `MONGO_URI=${uri}`));
} else if (settings.MONGO_URI !== uri) {
  throw new Error("Compose URI differs from the isolated database. Review backend/.env.compose before starting.");
}
console.log("Local database and API settings ready. Keep both environment files with the volume.");
