/**
 * One-off: assigns ownerless listings to a landlord account.
 *
 * Listings created before authentication existed — the seeded demo, mainly —
 * have a NULL owner_id and are therefore invisible to everyone. This hands them
 * to a real Clerk user.
 *
 * Usage:
 *   npm run db:claim                # only works when exactly one account exists
 *   npm run db:claim -- user_2abc…  # explicit Clerk user id
 *
 * Requires DATABASE_URL, and CLERK_SECRET_KEY when no id is given.
 * Idempotent: it only ever touches rows where owner_id IS NULL.
 */

import postgres from "postgres";

const url = process.env.DATABASE_URL;
if (!url) {
  console.error("DATABASE_URL is not set.");
  process.exit(1);
}

/** Resolves the Clerk user id to claim for, from argv or the Clerk API. */
async function resolveUserId() {
  const explicit = process.argv[2];
  if (explicit) return explicit;

  const secret = process.env.CLERK_SECRET_KEY;
  if (!secret) {
    console.error(
      "No user id given and CLERK_SECRET_KEY is not set.\n" +
        "Pass one explicitly: npm run db:claim -- user_xxx",
    );
    process.exit(1);
  }

  const res = await fetch("https://api.clerk.com/v1/users?limit=10", {
    headers: { Authorization: `Bearer ${secret}` },
  });
  if (!res.ok) {
    console.error(`Clerk API returned ${res.status}. Check CLERK_SECRET_KEY.`);
    process.exit(1);
  }

  const users = await res.json();
  if (!Array.isArray(users) || users.length === 0) {
    console.error("No Clerk account exists yet — sign up in the app first.");
    process.exit(1);
  }
  if (users.length > 1) {
    console.error(
      "Several Clerk accounts exist; refusing to guess. Pass the id explicitly:\n" +
        users
          .map((u) => `  ${u.id}  ${u.email_addresses?.[0]?.email_address ?? "(no email)"}`)
          .join("\n"),
    );
    process.exit(1);
  }
  return users[0].id;
}

const sql = postgres(url, { max: 1, prepare: false });

try {
  const ownerId = await resolveUserId();

  const claimed = await sql`
    UPDATE listings SET owner_id = ${ownerId}
    WHERE owner_id IS NULL
    RETURNING id`;

  if (claimed.length === 0) {
    console.log("Nothing to claim — every listing already has an owner.");
  } else {
    console.log(`✓ ${claimed.length} listing(s) assigned to ${ownerId}:`);
    for (const row of claimed) console.log(`   ${row.id}`);
  }
} catch (err) {
  console.error("Claim failed:", err);
  process.exitCode = 1;
} finally {
  await sql.end();
}
