const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onDocumentCreated } = require('firebase-functions/v2/firestore');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { getFirestore, FieldValue, Timestamp } = require('firebase-admin/firestore');
const { initializeApp } = require('firebase-admin/app');
const { getAuth } = require('firebase-admin/auth');
const { createQuestionCheckout, stripeWebhook } = require('./stripe');

initializeApp();
const db = getFirestore();
const MAX_VOTES = 1000;
const ROUND_MS = 72 * 60 * 60 * 1000;
const MAX_TEXT = 90;
const MAX_ANSWER = 32;

exports.createQuestionCheckout = createQuestionCheckout;
exports.stripeWebhook = stripeWebhook;

function requireAdmin(request) {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Anmeldung erforderlich.');
  if (request.auth.token.admin !== true) throw new HttpsError('permission-denied', 'Adminrechte erforderlich.');
}

function cleanText(value, max) {
  if (typeof value !== 'string') return '';
  return value.trim().replace(/\s+/g, ' ').slice(0, max);
}

async function writeAdminLog(transaction, request, action, targetId, extra = {}) {
  const ref = db.collection('adminLogs').doc();
  transaction.create(ref, {
    action,
    targetId,
    actorId: request.auth.uid,
    createdAt: FieldValue.serverTimestamp(),
    ...extra
  });
}

exports.castVote = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Anmeldung erforderlich.');
  if (request.auth.token.email_verified !== true) throw new HttpsError('failed-precondition', 'Bitte bestätige zuerst deine E-Mail-Adresse.');
  const { questionId, answer } = request.data || {};
  if (typeof questionId !== 'string' || !/^[A-Za-z0-9_-]{8,150}$/.test(questionId) || !['a', 'b'].includes(answer)) {
    throw new HttpsError('invalid-argument', 'Ungültige Abstimmungsdaten.');
  }

  const voteId = `${request.auth.uid}_${questionId}`;
  const voteRef = db.collection('votes').doc(voteId);
  const questionRef = db.collection('questions').doc(questionId);
  const resultRef = db.collection('results').doc(questionId);

  await db.runTransaction(async (transaction) => {
    const voteSnap = await transaction.get(voteRef);
    const questionSnap = await transaction.get(questionRef);
    if (voteSnap.exists) throw new HttpsError('already-exists', 'Du hast für diese Frage bereits abgestimmt.');
    if (!questionSnap.exists || questionSnap.data().status !== 'active') throw new HttpsError('failed-precondition', 'Diese Frage ist nicht mehr aktiv.');
    const question = questionSnap.data();
    const total = Number(question.totalVotes || 0);
    if (total >= MAX_VOTES) throw new HttpsError('failed-precondition', 'Das Abstimmungslimit ist erreicht.');

    const nextTotal = total + 1;
    const completes = nextTotal >= MAX_VOTES;
    transaction.create(voteRef, { userId: request.auth.uid, questionId, answer, createdAt: FieldValue.serverTimestamp() });
    transaction.update(questionRef, {
      totalVotes: nextTotal,
      [`answerCounts.${answer}`]: FieldValue.increment(1),
      status: completes ? 'completed' : 'active',
      endedAt: completes ? FieldValue.serverTimestamp() : null,
      updatedAt: FieldValue.serverTimestamp()
    });
    transaction.set(resultRef, {
      questionId,
      totalVotes: nextTotal,
      [`answerCounts.${answer}`]: FieldValue.increment(1),
      endedAt: completes ? FieldValue.serverTimestamp() : null,
      updatedAt: FieldValue.serverTimestamp()
    }, { merge: true });
  });

  return { ok: true, questionId };
});

exports.moderateSubmission = onCall(async (request) => {
  requireAdmin(request);
  const { submissionId, action } = request.data || {};
  const allowed = ['approve', 'reject', 'edit', 'delete', 'prioritize'];
  if (typeof submissionId !== 'string' || !allowed.includes(action)) throw new HttpsError('invalid-argument', 'Ungültige Moderationsaktion.');

  const submissionRef = db.collection('submissions').doc(submissionId);
  await db.runTransaction(async (transaction) => {
    const snapshot = await transaction.get(submissionRef);
    if (!snapshot.exists) throw new HttpsError('not-found', 'Einreichung nicht gefunden.');
    const submission = snapshot.data();
    if (action === 'delete') {
      transaction.delete(submissionRef);
      await writeAdminLog(transaction, request, 'submission.delete', submissionId);
      return;
    }
    if (action === 'edit') {
      const text = cleanText(request.data.text, MAX_TEXT);
      const answerA = cleanText(request.data.answerA, MAX_ANSWER);
      const answerB = cleanText(request.data.answerB, MAX_ANSWER);
      if ((text && text.length < 8) || (answerA && answerA.length < 1) || (answerB && answerB.length < 1) || (answerA && answerB && answerA.toLowerCase() === answerB.toLowerCase())) {
        throw new HttpsError('invalid-argument', 'Frage und Antworten sind ungültig.');
      }
      const patch = { updatedAt: FieldValue.serverTimestamp(), moderatedBy: request.auth.uid };
      if (text) patch.text = text;
      if (answerA) patch.answerA = answerA;
      if (answerB) patch.answerB = answerB;
      transaction.update(submissionRef, patch);
      await writeAdminLog(transaction, request, 'submission.edit', submissionId);
      return;
    }
    if (action === 'reject') {
      transaction.update(submissionRef, { status: 'rejected', moderationNote: cleanText(request.data.moderationNote, 500), moderatedBy: request.auth.uid, moderatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      await writeAdminLog(transaction, request, 'submission.reject', submissionId);
      return;
    }
    if (action === 'prioritize') {
      const priorityBid = Number(request.data.priorityBid);
      if (!Number.isFinite(priorityBid) || priorityBid < 0) throw new HttpsError('invalid-argument', 'Ungültiges Prioritätsgebot.');
      transaction.update(submissionRef, { priorityBid, updatedAt: FieldValue.serverTimestamp(), moderatedBy: request.auth.uid });
      await writeAdminLog(transaction, request, 'submission.prioritize', submissionId, { priorityBid });
      return;
    }

    if (submission.status !== 'submitted') throw new HttpsError('failed-precondition', 'Diese Einreichung ist nicht freigabebereit.');
    const questionRef = db.collection('questions').doc();
    const queueRef = db.collection('queue').doc(questionRef.id);
    transaction.create(questionRef, {
      text: submission.text,
      answerA: submission.answerA,
      answerB: submission.answerB,
      category: submission.category || 'everyday',
      status: 'queued',
      visibility: 'private',
      submittedBy: submission.ownerId,
      submissionId,
      createdAt: FieldValue.serverTimestamp(),
      startedAt: null,
      endedAt: null,
      totalVotes: 0,
      answerCounts: { a: 0, b: 0 },
      priorityBid: Number(submission.priorityBid || 1),
      updatedAt: FieldValue.serverTimestamp()
    });
    transaction.create(queueRef, { questionId: questionRef.id, status: 'queued', priorityBid: Number(submission.priorityBid || 1), createdAt: FieldValue.serverTimestamp() });
    transaction.update(submissionRef, { status: 'approved', questionId: questionRef.id, moderatedBy: request.auth.uid, moderatedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
    await writeAdminLog(transaction, request, 'submission.approve', submissionId, { questionId: questionRef.id });
  });

  return { ok: true };
});

exports.deleteMyAccount = onCall(async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Anmeldung erforderlich.');
  if (request.auth.token.admin === true) throw new HttpsError('failed-precondition', 'Admin-Konten müssen über einen geschützten Betreiberprozess gelöscht werden.');
  const uid = request.auth.uid;
  const collections = [
    ['submissions', 'ownerId'],
    ['payments', 'userId'],
    ['votes', 'userId']
  ];
  for (const [collection, field] of collections) {
    const snapshot = await db.collection(collection).where(field, '==', uid).get();
    for (let index = 0; index < snapshot.docs.length; index += 400) {
      const batch = db.batch();
      snapshot.docs.slice(index, index + 400).forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
  }
  await db.collection('users').doc(uid).delete();
  await getAuth().deleteUser(uid);
  return { ok: true };
});

exports.finalizeVoteRound = onDocumentCreated('votes/{voteId}', async () => null);

exports.rotateQuestions = onSchedule('every 15 minutes', async () => {
  const now = Date.now();
  await db.runTransaction(async (transaction) => {
    const active = await transaction.get(db.collection('questions').where('status', '==', 'active').limit(1));
    const next = await transaction.get(db.collection('questions').where('status', '==', 'queued').orderBy('priorityBid', 'desc').orderBy('createdAt', 'asc').limit(1));
    if (!active.empty) {
      const current = active.docs[0];
      const data = current.data();
      const startedAt = data.startedAt instanceof Timestamp ? data.startedAt.toMillis() : 0;
      const expired = startedAt > 0 && now - startedAt >= ROUND_MS;
      const reachedLimit = Number(data.totalVotes || 0) >= MAX_VOTES;
      if (expired || reachedLimit) transaction.update(current.ref, { status: 'completed', visibility: 'public', endedAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() });
      else return;
    }
    if (!next.empty) {
      const nextRef = next.docs[0].ref;
      transaction.update(nextRef, { status: 'active', startedAt: FieldValue.serverTimestamp(), visibility: 'public', updatedAt: FieldValue.serverTimestamp() });
      transaction.update(db.collection('queue').doc(next.docs[0].id), { status: 'active', startedAt: FieldValue.serverTimestamp() });
    }
  });
  return null;
});
