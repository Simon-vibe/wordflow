#!/usr/bin/env node
/**
 * Seed script: Import Ogden 850 wordlist into Cloudflare D1
 *
 * Usage (run from project root):
 *   npx tsx scripts/seed-ogden850.ts           # local dev D1
 *   npx tsx scripts/seed-ogden850.ts --remote  # production Cloudflare D1
 *
 * Strategy: split into batches of 200 words → run each batch separately
 */

const { execSync } = require('child_process');
const { readFileSync, writeFileSync, unlinkSync } = require('fs');
const { join } = require('path');
const { randomUUID } = require('crypto');

const REMOTE = process.argv.includes('--remote');
const DB_FLAG = REMOTE ? '--remote' : '--local';
const WORKER_DIR = join(__dirname, '../worker');
const BATCH_SIZE = 200; // ~60KB per batch — well within Wrangler limits

function runWithOutput(cmd, cwd = WORKER_DIR) {
  execSync(cmd, { cwd, stdio: 'inherit' });
}

function esc(s) {
  return String(s).replace(/'/g, "''");
}

function writeTmp(name, sql) {
  const path = join(WORKER_DIR, name);
  writeFileSync(path, sql);
  return path;
}

function removeTmp(path) {
  try { unlinkSync(path); } catch {}
}

async function main() {
  console.log(`\n🌱 Seeding Ogden 850 to D1 (${REMOTE ? 'REMOTE ☁️' : 'LOCAL 💻'})...\n`);

  const words = JSON.parse(
    readFileSync(join(__dirname, '../data/ogden-850.json'), 'utf-8')
  );

  const now = Date.now();

  // ── Step 1: Apply schema ─────────────────────────────────────────────────
  console.log('📋 Step 1: Applying schema...');
  const schemaSql = readFileSync(join(WORKER_DIR, 'src/db/schema.sql'), 'utf-8');
  const schemaPath = writeTmp('_seed_schema.sql', schemaSql);
  try {
    runWithOutput(`npx wrangler d1 execute wordflow-db ${DB_FLAG} --file="${schemaPath}"`);
  } finally { removeTmp(schemaPath); }

  // ── Step 2: Check for existing wordlist ───────────────────────────────────
  let wordlistId;
  const checkResult = execSync(
    `npx wrangler d1 execute wordflow-db ${DB_FLAG} --command="SELECT id FROM wordlists WHERE slug='ogden-850'" --json`,
    { cwd: WORKER_DIR, stdio: 'pipe' }
  ).toString();

  let existing = null;
  try {
    const parsed = JSON.parse(checkResult);
    existing = parsed[0]?.results?.[0]?.id;
  } catch {}

  if (existing) {
    wordlistId = existing;
    console.log(`\n📚 Step 2: Found existing wordlist (${wordlistId}), skipping insert.`);
  } else {
    wordlistId = randomUUID();
    console.log(`\n📚 Step 2: Creating wordlist (${wordlistId})...`);
    const wlSql = `INSERT OR IGNORE INTO wordlists (id, name, slug, description, word_count, is_system, is_free, created_at)
VALUES (
  '${wordlistId}',
  'Ogden''s Basic English 850',
  'ogden-850',
  'The 850 essential English words selected by C.K. Ogden. Covers the most common verbs, nouns, adjectives, and adverbs in everyday English.',
  ${words.length},
  1, 1, ${now}
);`;
    const wlPath = writeTmp('_seed_wl.sql', wlSql);
    try {
      runWithOutput(`npx wrangler d1 execute wordflow-db ${DB_FLAG} --file="${wlPath}"`);
    } finally { removeTmp(wlPath); }
  }

  // ── Step 3: Check existing word count ─────────────────────────────────────
  const countResult = execSync(
    `npx wrangler d1 execute wordflow-db ${DB_FLAG} --command="SELECT COUNT(*) as n FROM wordlist_words WHERE wordlist_id='${wordlistId}'" --json`,
    { cwd: WORKER_DIR, stdio: 'pipe' }
  ).toString();
  let existingCount = 0;
  try {
    const parsed = JSON.parse(countResult);
    existingCount = parsed[0]?.results?.[0]?.n ?? 0;
  } catch {}

  const remaining = words.slice(existingCount);
  if (remaining.length === 0) {
    console.log(`\n✅ All ${words.length} words already seeded!`);
    return;
  }

  console.log(`\n📝 Step 3: Inserting ${remaining.length} words (skipping ${existingCount} already done)...`);

  // ── Step 4: Insert in batches ─────────────────────────────────────────────
  const totalBatches = Math.ceil(remaining.length / BATCH_SIZE);

  for (let b = 0; b < totalBatches; b++) {
    const batch = remaining.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
    const sortOffset = existingCount + b * BATCH_SIZE;

    const lines = [];
    for (let i = 0; i < batch.length; i++) {
      const w = batch[i];
      const wordId = randomUUID();
      const sortOrder = sortOffset + i + 1;
      lines.push(
        `INSERT OR IGNORE INTO words (id, word, pos, definition, example, created_at) ` +
        `VALUES ('${wordId}','${esc(w.word)}','${esc(w.pos)}','${esc(w.definition)}','${esc(w.example)}',${now});`
      );
      lines.push(
        `INSERT OR IGNORE INTO wordlist_words (wordlist_id, word_id, sort_order) ` +
        `VALUES ('${wordlistId}','${wordId}',${sortOrder});`
      );
    }

    const batchSql = lines.join('\n');
    const batchPath = writeTmp(`_seed_batch_${b}.sql`, batchSql);

    process.stdout.write(
      `  Batch ${b + 1}/${totalBatches} (${batch.length} words)... `
    );

    try {
      execSync(
        `npx wrangler d1 execute wordflow-db ${DB_FLAG} --file="${batchPath}"`,
        { cwd: WORKER_DIR, stdio: 'pipe' }
      );
      console.log('✓');
    } catch (e) {
      console.log('✗ FAILED');
      console.error(e.message);
      removeTmp(batchPath);
      throw e;
    } finally {
      removeTmp(batchPath);
    }
  }

  // ── Step 5: Verify ────────────────────────────────────────────────────────
  const verifyResult = execSync(
    `npx wrangler d1 execute wordflow-db ${DB_FLAG} --command="SELECT COUNT(*) as n FROM words" --json`,
    { cwd: WORKER_DIR, stdio: 'pipe' }
  ).toString();
  let finalCount = 0;
  try {
    const parsed = JSON.parse(verifyResult);
    finalCount = parsed[0]?.results?.[0]?.n ?? 0;
  } catch {}

  console.log(`\n✅ Done! ${finalCount} words in database.`);
  console.log(`   Wordlist ID: ${wordlistId}`);
}

main().catch((e) => {
  console.error('\n❌ Seed failed:', e.message);
  process.exit(1);
});
