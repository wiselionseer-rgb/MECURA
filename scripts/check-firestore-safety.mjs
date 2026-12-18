#!/usr/bin/env node
/**
 * Permanent Firestore Cost & Traffic Safety Audit
 *
 * Automatically runs during `npm run lint` to block regressions that could cause
 * runaway Firestore reads or egress spikes:
 *  1. Prohibits polling `/api/queue` or Firestore collections inside `setInterval`.
 *  2. Prohibits unbounded `onSnapshot(collection(...))` calls without `limit(...)`.
 *  3. Prohibits eager global `subscribeToQueue()` calls inside `App.tsx` or `AppLayout.tsx`.
 *  4. Prohibits unbounded `getDocs(collection(db, "queue" | "payments" | "users"))` in `server.ts`.
 *  5. Verifies that runtime guardrails (`src/utils/firestoreGuard.ts` and `firestoreTrafficGuard` in `server.ts`) remain intact.
 */

import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const errors = [];

function walk(dir, files = []) {
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (/\.(ts|tsx|js|jsx|mjs|cjs)$/.test(entry.name)) {
      files.push(full);
    }
  }
  return files;
}

const sourceFiles = [
  ...walk(path.join(ROOT, 'src')),
  path.join(ROOT, 'server.ts'),
].filter((f) => fs.existsSync(f));

for (const filePath of sourceFiles) {
  const rel = path.relative(ROOT, filePath);
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');

  lines.forEach((line, idx) => {
    const lineNo = idx + 1;
    const trimmed = line.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('*')) return;

    // Rule 1: Never poll /api/queue or syncWithServerQueue inside setInterval
    if (/setInterval\s*\([^)]*(syncWithServerQueue|\/api\/queue|getDocs\s*\()/i.test(line)) {
      errors.push(`${rel}:${lineNo} — Forbidden Firestore/queue polling inside setInterval.`);
    }

    // Rule 2: Never attach an unbounded onSnapshot(collection(...)) without query(..., limit(...))
    if (/onSnapshot\s*\(\s*collection\s*\(/.test(line)) {
      errors.push(`${rel}:${lineNo} — Unbounded onSnapshot(collection(...)) detected. Wrap in query(..., limit(N)).`);
    }

    // Rule 3: Never pass an unbounded query(collection(db, 'queue'|'users'|'payments'|'pharmacy_orders'|'coupons'|'notifications'|'global_notifications'|'active_consultations'|'appointments'|'blocked_dates')) directly to onSnapshot without limit()
    const multiDocQueryMatch = line.match(
      /query\s*\(\s*collection\s*\(\s*db\s*,\s*['"`](queue|users|payments|pharmacy_orders|coupons|notifications|global_notifications|active_consultations|appointments|blocked_dates|support_requests)['"`]/
    );
    if (multiDocQueryMatch) {
      // Check current line + next 2 lines for `limit(` or `where(`
      const windowText = lines.slice(idx, idx + 3).join(' ');
      if (!windowText.includes('limit(') && !windowText.includes('where(')) {
        errors.push(
          `${rel}:${lineNo} — Unbounded collection query on "${multiDocQueryMatch[1]}" without limit() or where().`
        );
      }
    }

    // Rule 4: Never run unbounded getDocs(collection(db, "queue"|"payments"|"users")) or getDocs(usersRef)
    if (/getDocs\s*\(\s*collection\s*\(\s*db\s*,\s*['"`](queue|payments|users|pharmacy_orders)['"`]\s*\)\s*\)/.test(line)) {
      errors.push(`${rel}:${lineNo} — Unbounded getDocs(collection(...)) scan detected. Add where() and/or limit().`);
    }
    if (/getDocs\s*\(\s*usersRef\s*\)/.test(line)) {
      errors.push(`${rel}:${lineNo} — Full users collection scan getDocs(usersRef) detected. Use an indexed where() query.`);
    }
  });

  // Rule 5: Prevent eager global subscribeToQueue() in App.tsx and AppLayout.tsx
  if (rel === 'src/App.tsx' || rel === 'src/components/layout/AppLayout.tsx') {
    if (/\bsubscribeToQueue\s*\(\s*\)/.test(content)) {
      errors.push(
        `${rel} — Eager global subscribeToQueue() is forbidden in App/AppLayout (causes reads on every visitor).`
      );
    }
  }
}

// Rule 6: Ensure runtime guardrails exist and are wired
const guardFile = path.join(ROOT, 'src/utils/firestoreGuard.ts');
if (!fs.existsSync(guardFile)) {
  errors.push('Missing runtime guardrail module: src/utils/firestoreGuard.ts');
}
const serverContent = fs.existsSync(path.join(ROOT, 'server.ts'))
  ? fs.readFileSync(path.join(ROOT, 'server.ts'), 'utf8')
  : '';
if (!serverContent.includes('firestoreTrafficGuard') || !serverContent.includes('/api/admin/firestore-guard')) {
  errors.push('server.ts is missing firestoreTrafficGuard or /api/admin/firestore-guard endpoint.');
}

if (errors.length > 0) {
  console.error('\n❌ [FIRESTORE SAFETY AUDIT FAILED]');
  for (const err of errors) {
    console.error(`  - ${err}`);
  }
  console.error('\nFix the items above to protect against unexpected Firestore read/egress costs.\n');
  process.exit(1);
}

console.log('✅ [FIRESTORE SAFETY AUDIT PASSED] No runaway polls, unbounded scans, or duplicate global listeners found.');
