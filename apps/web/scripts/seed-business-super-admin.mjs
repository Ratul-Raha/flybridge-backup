/**
 * Seed the first FlyBridge Business Super Admin (idempotent).
 * Run with: node scripts/seed-business-super-admin.mjs
 */
import mongoose from "mongoose";
import crypto from "crypto";

const uri = process.env.MONGODB_URI;
const dbName = process.env.MONGODB_DB || "flybridge";
if (!uri) {
  console.error("MONGODB_URI is required");
  process.exit(1);
}

function hashPassword(password) {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$8$1$${salt.toString("hex")}$${hash.toString("hex")}`;
}

const email = (process.env.BUSINESS_BOOTSTRAP_SUPER_ADMIN_EMAIL || "dev@flybridgeedu.com").toLowerCase();
const name = process.env.BUSINESS_BOOTSTRAP_SUPER_ADMIN_NAME || "Goutom Dash";
const password = process.env.BUSINESS_BOOTSTRAP_SUPER_ADMIN_PASSWORD || "123456";

await mongoose.connect(uri, { dbName });
const users = mongoose.connection.collection("business_users");
const count = await users.countDocuments();
if (count > 0) {
  console.log(`business_users already has ${count} account(s); skipping bootstrap.`);
} else {
  await users.insertOne({
    name,
    email,
    passwordHash: hashPassword(password),
    globalRole: "super_admin",
    status: "active",
    mustChangePassword: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  console.log(`Created Super Admin: ${name} <${email}>`);
}
await mongoose.disconnect();
