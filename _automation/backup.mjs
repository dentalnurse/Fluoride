// Weekly backup of the Fluoride course database (Firestore).
// Run by .github/workflows/backup.yml. Writes every document of every top-level
// collection to backup/<collection>.json, with dates stored as ISO text.
// The workflow then encrypts the folder with BACKUP_PASSPHRASE before keeping it,
// so the backup can only be opened by someone who knows that passphrase.

import fs from 'node:fs';
import path from 'node:path';
import admin from 'firebase-admin';

if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
  console.log('Backups are not set up yet: the FIREBASE_SERVICE_ACCOUNT secret is missing. Nothing was backed up.');
  process.exit(0);
}

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();
const outDir = path.resolve(process.argv[2] || 'backup');
fs.mkdirSync(outDir, { recursive: true });

// Turn Firestore values into plain JSON (dates as ISO strings, references as paths)
function plain(v) {
  if (v === null || v === undefined) return v;
  if (v instanceof admin.firestore.Timestamp) return { __timestamp: v.toDate().toISOString() };
  if (v instanceof admin.firestore.DocumentReference) return { __ref: v.path };
  if (v instanceof admin.firestore.GeoPoint) return { __geo: [v.latitude, v.longitude] };
  if (Array.isArray(v)) return v.map(plain);
  if (typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = plain(x); return o; }
  return v;
}

const collections = await db.listCollections();
const summary = [];
for (const col of collections) {
  const snap = await col.get();
  const docs = {};
  snap.forEach(d => { docs[d.id] = plain(d.data()); });
  fs.writeFileSync(path.join(outDir, col.id + '.json'), JSON.stringify(docs, null, 1));
  summary.push(col.id + ': ' + snap.size);
}
fs.writeFileSync(path.join(outDir, 'README.txt'),
  'Fluoride course database backup\nTaken: ' + new Date().toISOString() + '\n\n' + summary.join('\n') + '\n');
console.log('Backed up ' + collections.length + ' collections (' + summary.join(', ') + ')');
