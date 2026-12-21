import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";

const email = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
if (!email || !email.includes("@")) throw new Error("ADMIN_EMAIL must be set to the administrator email.");
const operator = String(process.env.BREAK_GLASS_OPERATOR || "").trim();
const reason = String(process.env.BREAK_GLASS_REASON || "").trim();
if (!operator) throw new Error("BREAK_GLASS_OPERATOR must identify the approved operator.");
if (!reason) throw new Error("BREAK_GLASS_REASON must document why the break-glass reset is required.");

const password = crypto.randomBytes(24).toString("base64url");
const salt = crypto.randomBytes(16).toString("hex");
const hash = crypto.pbkdf2Sync(password, Buffer.from(salt, "utf8"), 220000, 64, "sha512").toString("hex");
const sqlEmail = email.replaceAll("'", "''");
const sqlOperator = operator.replaceAll("'", "''");
const sqlReason = reason.replaceAll("'", "''");
const sql = `UPDATE users SET password_salt = 'v2$${salt}', password_hash = '${hash}', updated_at = CURRENT_TIMESTAMP WHERE lower(email) = '${sqlEmail}' AND role = 'admin'; DELETE FROM sessions WHERE user_id IN (SELECT id FROM users WHERE lower(email) = '${sqlEmail}' AND role = 'admin'); INSERT INTO admin_security_events (event_type, actor, target_email, reason) SELECT 'admin_password_rotated', '${sqlOperator}', lower(email), '${sqlReason}' FROM users WHERE lower(email) = '${sqlEmail}' AND role = 'admin';`;

const result = spawnSync("npx", ["wrangler", "d1", "execute", "sensen-db", "--remote", "--yes", "--json", "--command", sql], {
  cwd: path.resolve(import.meta.dirname, ".."),
  stdio: ["ignore", "pipe", "inherit"],
});
if (result.status !== 0) throw new Error(`D1 password rotation failed with exit code ${result.status}`);
const execution = JSON.parse(String(result.stdout || ""));
const changedUsers = execution.filter((item) => Number(item?.meta?.changes || 0) > 0).length;
if (changedUsers < 1) throw new Error("D1 password rotation did not update an administrator row.");

const outputPath = path.join(os.tmpdir(), `sensen-admin-credentials-${Date.now()}.txt`);
fs.writeFileSync(outputPath, `ADMIN_EMAIL=${email}\nADMIN_PASSWORD=${password}\n`, { mode: 0o600, encoding: "utf8" });
fs.chmodSync(outputPath, 0o600);
console.log(outputPath);
