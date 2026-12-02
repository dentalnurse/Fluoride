// Daily course-expiry reminders for the Fluoride Varnish course.
// Run by .github/workflows/expiry-reminders.yml every morning.
//
// Sends each learner (approved, not archived, not yet passed everything):
//   - a reminder 30 days before their course expires
//   - a reminder 7 days before
//   - a notice on the day it expires
// Each one is sent once per expiry date (an extension gives a new expiry date, so
// reminders start again for the new date). Emily gets one summary email per run.
//
// Needs two GitHub secrets: FIREBASE_SERVICE_ACCOUNT (the JSON key) and
// EMAILJS_PRIVATE_KEY. Set DRY_RUN=true to only print what would be sent.

import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import admin from 'firebase-admin';

const DRY_RUN = String(process.env.DRY_RUN || '').toLowerCase() === 'true';
const ADMIN_TO = 'emily@dentalnurse.training';
const SITE = 'https://fluoride.dentalnurse.training';
const DAY = 24 * 60 * 60 * 1000;

// Read the same settings the website uses (EmailJS IDs, course length, fee)
const here = path.dirname(fileURLToPath(import.meta.url));
const cfgSrc = fs.readFileSync(path.join(here, '..', 'js', 'config.js'), 'utf8');
const ctx = {}; vm.createContext(ctx);
vm.runInContext(cfgSrc + '\n;this.__cfg = { EMAILJS_CONFIG, COURSE_DURATION_MONTHS, EXTENSION_FEE };', ctx);
const { EMAILJS_CONFIG, COURSE_DURATION_MONTHS, EXTENSION_FEE } = ctx.__cfg;

if (!process.env.FIREBASE_SERVICE_ACCOUNT || (!DRY_RUN && !process.env.EMAILJS_PRIVATE_KEY)) {
  console.log('Expiry reminders are not set up yet: add the FIREBASE_SERVICE_ACCOUNT and EMAILJS_PRIVATE_KEY secrets in GitHub. Nothing was sent.');
  process.exit(0);
}

admin.initializeApp({ credential: admin.credential.cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const db = admin.firestore();

const ukDate = (d) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Europe/London' });
const firstName = (n) => String(n || '').trim().split(/\s+/)[0] || 'there';
const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function sendEmail(params) {
  if (DRY_RUN) return;
  for (let attempt = 1; attempt <= 2; attempt++) {
    const res = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        service_id: EMAILJS_CONFIG.serviceId,
        template_id: EMAILJS_CONFIG.templateId,
        user_id: EMAILJS_CONFIG.publicKey,
        accessToken: process.env.EMAILJS_PRIVATE_KEY,
        template_params: params
      })
    });
    if (res.ok) { await sleep(1500); return; }
    const text = await res.text();
    if (attempt === 2) throw new Error('EmailJS ' + res.status + ': ' + text);
    await sleep(3000);
  }
}

function expiryDate(l) {
  const enrolled = l.enrolledAt && l.enrolledAt.toDate ? l.enrolledAt.toDate() : null;
  if (!enrolled) return null;
  const d = new Date(enrolled);
  d.setMonth(d.getMonth() + (COURSE_DURATION_MONTHS || 4) + (l.extensionMonths || 0));
  return d;
}

function message(stage, l, exp, days) {
  const extLink = SITE + '/extension-payment.html?name=' + encodeURIComponent(l.name || '') + '&email=' + encodeURIComponent(l.email || '');
  const sign = '\n\nIf you have any questions, please reply to this email.\n\nKind regards,\nEmily Bremner\nDental Nurse Training\nemily@dentalnurse.training';
  if (stage === 'expired') {
    return {
      subject: 'Your Dental Nurse Training course access has expired',
      body: 'Dear ' + firstName(l.name) + ',\n\nYour access to the Dental Nurse Training Fluoride Varnish Application Course expired on ' + ukDate(exp) + '.\n\n'
        + 'If you would like to finish the course, you can buy a 1-month extension for ' + EXTENSION_FEE + '. Log in at ' + SITE + '/login.html and you will be taken to the extension page, or use this link:\n\n' + extLink + sign
    };
  }
  return {
    subject: 'Your Dental Nurse Training course access ends on ' + ukDate(exp),
    body: 'Dear ' + firstName(l.name) + ',\n\nThis is a reminder that your access to the Dental Nurse Training Fluoride Varnish Application Course ends on ' + ukDate(exp) + ' (' + days + ' day' + (days === 1 ? '' : 's') + ' from today).\n\n'
      + 'Please make sure all of your work is submitted before then. You can log in here: ' + SITE + '/login.html\n\n'
      + 'If you need more time, you can buy a 1-month extension for ' + EXTENSION_FEE + ' using this link:\n\n' + extLink + '\n\nIf you have already completed the course, no action is needed.' + sign
  };
}

const LABEL = { d30: '30-day reminder', d7: '7-day reminder', expired: 'expiry notice' };
const now = new Date();
const sent = [], failed = [];

const snap = await db.collection('learners').get();
for (const docSnap of snap.docs) {
  const l = docSnap.data();
  if (!l.unlocked || l.archived || !l.email) continue;
  if (l.writtenPassed && l.practicalPassed && l.reflectionPassed) continue;
  const exp = expiryDate(l);
  if (!exp) continue;
  const days = Math.ceil((exp - now) / DAY);
  const stage = days <= 0 ? 'expired' : days <= 7 ? 'd7' : days <= 30 ? 'd30' : null;
  if (!stage) continue;
  if (stage === 'expired' && days < -7) continue; // don't email people whose course ended long ago
  const key = exp.toISOString().slice(0, 10);
  const already = ((l.expiryReminders || {})[key] || {})[stage];
  if (already) continue;

  const m = message(stage, l, exp, days);
  try {
    await sendEmail({
      to_email: l.email, to_name: firstName(l.name), subject: m.subject, message: m.body,
      learner_name: l.name || '', learner_email: l.email, learner_gdc: l.gdc || '',
      submission_type: 'Course expiry ' + LABEL[stage], file_url: SITE + '/login.html',
      submitted_at: now.toLocaleString('en-GB', { timeZone: 'Europe/London' })
    });
    if (!DRY_RUN) {
      await docSnap.ref.set({ expiryReminders: { [key]: { [stage]: admin.firestore.FieldValue.serverTimestamp() } } }, { merge: true });
    }
    sent.push(LABEL[stage] + ': ' + l.name + ' (' + l.email + '), course ' + (days <= 0 ? 'expired' : 'ends') + ' ' + ukDate(exp));
  } catch (e) {
    failed.push(l.name + ' (' + l.email + '): ' + e.message);
  }
}

console.log((DRY_RUN ? '[DRY RUN - nothing sent] ' : '') + 'Checked ' + snap.size + ' learners.');
sent.forEach(s => console.log('  ' + (DRY_RUN ? 'Would send ' : 'Sent ') + s));
failed.forEach(f => console.log('  FAILED ' + f));

if ((sent.length || failed.length) && !DRY_RUN) {
  await sendEmail({
    to_email: ADMIN_TO, to_name: 'Emily',
    subject: 'Course expiry reminders sent today (' + sent.length + ')',
    message: 'Hi Emily,\n\nThe daily expiry check has run.\n\n'
      + (sent.length ? 'Sent:\n' + sent.map(s => '- ' + s).join('\n') + '\n\n' : '')
      + (failed.length ? 'Could not send (please contact these learners yourself):\n' + failed.map(f => '- ' + f).join('\n') + '\n\n' : '')
      + 'Dental Nurse Training',
    learner_name: '', learner_email: '', learner_gdc: '',
    submission_type: 'Daily expiry reminders', file_url: SITE + '/admin/index.html',
    submitted_at: now.toLocaleString('en-GB', { timeZone: 'Europe/London' })
  }).catch(e => console.log('Summary email failed: ' + e.message));
}
if (failed.length) process.exitCode = 1;
