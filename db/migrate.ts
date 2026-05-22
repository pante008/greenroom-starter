/**
 * Applies additive schema changes to data/greenroom.db.
 * Safe to run repeatedly (skips columns that already exist).
 */

import { createClient } from "@libsql/client";
import path from "path";

const dbPath = path.resolve(process.cwd(), "data/greenroom.db");
const url = process.env.DATABASE_URL ?? `file:${dbPath}`;

const client = createClient({ url });

type ColumnDef = { table: string; column: string; ddl: string };

const ADDITIVE_COLUMNS: ColumnDef[] = [
  {
    table: "deals",
    column: "settlement_recoup_policy",
    ddl: "ALTER TABLE deals ADD COLUMN settlement_recoup_policy TEXT",
  },
  {
    table: "deals",
    column: "terms_locked_at",
    ddl: "ALTER TABLE deals ADD COLUMN terms_locked_at INTEGER",
  },
  {
    table: "deals",
    column: "agent_attested_by",
    ddl: "ALTER TABLE deals ADD COLUMN agent_attested_by TEXT",
  },
  {
    table: "deals",
    column: "agent_attested_at",
    ddl: "ALTER TABLE deals ADD COLUMN agent_attested_at INTEGER",
  },
  {
    table: "deals",
    column: "attestation_channel",
    ddl: "ALTER TABLE deals ADD COLUMN attestation_channel TEXT",
  },
  {
    table: "deals",
    column: "attestation_envelope_id",
    ddl: "ALTER TABLE deals ADD COLUMN attestation_envelope_id TEXT",
  },
  {
    table: "settlements",
    column: "agent_signoff_text",
    ddl: "ALTER TABLE settlements ADD COLUMN agent_signoff_text TEXT",
  },
  {
    table: "settlements",
    column: "agent_signed_at",
    ddl: "ALTER TABLE settlements ADD COLUMN agent_signed_at INTEGER",
  },
];

async function columnExists(table: string, column: string): Promise<boolean> {
  const result = await client.execute(`PRAGMA table_info(${table})`);
  return result.rows.some((row) => {
    const name = row.name ?? row[1];
    return name === column;
  });
}

async function main() {
  let applied = 0;
  for (const { table, column, ddl } of ADDITIVE_COLUMNS) {
    if (await columnExists(table, column)) continue;
    await client.execute(ddl);
    applied++;
    console.log(`  + ${table}.${column}`);
  }
  if (applied === 0) {
    console.log("✓ Database schema is up to date");
  } else {
    console.log(`✓ Applied ${applied} column migration(s)`);
  }
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
