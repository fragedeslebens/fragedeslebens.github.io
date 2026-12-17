const { onCall, onRequest, HttpsError } = require('firebase-functions/v2/https');
const { defineSecret } = require('firebase-functions/params');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');
const Stripe = require('stripe');

const stripeSecretKey = defineSecret('STRIPE_SECRET_KEY');
const stripeWebhookSecret = defineSecret('STRIPE_WEBHOOK_SECRET');
const database = () => getFirestore();

function clean(value, max) {
  return typeof value === 'string' ? value.trim().replace(/\s+/g, ' ').slice(0, max) : '';
}

function validReturnUrl(value) {
  return typeof value === 'string' && (/^https:\/\//.test(value) || /^http:\/\/localhost(?::\d+)?\//.test(value));
}

exports.createQuestionCheckout = onCall({ secrets: [stripeSecretKey] }, async (request) => {
  if (!request.auth) throw new HttpsError('unauthenticated', 'Anmeldung erforderlich.');
  if (request.auth.token.email_verified !== true) throw new HttpsError('failed-precondition', 'Bitte bestätige zuerst deine E-Mail-Adresse.');
  const text = clean(request.data?.text, 90);
  const answerA = clean(request.data?.answerA, 32);
  const answerB = clean(request.data?.answerB, 32);
  const successUrl = request.data?.successUrl;
  const cancelUrl = request.data?.cancelUrl;
  if (text.length < 8 || !answerA || !answerB || answerA.toLowerCase() === answerB.toLowerCase() || !validReturnUrl(successUrl) || !validReturnUrl(cancelUrl)) {
    throw new HttpsError('invalid-argument', 'Ungültige Einreichungs- oder Rücksprungdaten.');
  }

  let stripe;
  try { stripe = Stripe(stripeSecretKey.value()); } catch (error) { throw new HttpsError('failed-precondition', 'Stripe ist für dieses Projekt noch nicht eingerichtet.'); }
  const db = database();
  const submissionRef = db.collection('submissions').doc();
  const paymentRef = db.collection('payments').doc();
  await submissionRef.create({
    ownerId: request.auth.uid,
    text,
    answerA,
    answerB,
    status: 'payment_pending',
    paymentId: paymentRef.id,
    priorityBid: 1,
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: FieldValue.serverTimestamp()
  });
  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      line_items: [{ price_data: { currency: 'eur', product_data: { name: 'Frage einreichen' }, unit_amount: 100 }, quantity: 1 }],
      success_url: successUrl,
      cancel_url: cancelUrl,
      client_reference_id: submissionRef.id,
      metadata: { submissionId: submissionRef.id, paymentId: paymentRef.id, userId: request.auth.uid, kind: 'question_submission' }
    });
    await paymentRef.create({ userId: request.auth.uid, submissionId: submissionRef.id, provider: 'stripe', providerSessionId: session.id, amount: 100, currency: 'eur', status: 'pending', createdAt: FieldValue.serverTimestamp() });
    return { url: session.url };
  } catch (error) {
    await submissionRef.update({ status: 'checkout_failed', paymentError: 'checkout_creation_failed', updatedAt: FieldValue.serverTimestamp() });
    console.error('Stripe checkout creation failed', error);
    throw new HttpsError('internal', 'Die sichere Zahlung konnte nicht vorbereitet werden.');
  }
});

exports.stripeWebhook = onRequest({ secrets: [stripeSecretKey, stripeWebhookSecret] }, async (request, response) => {
  let event;
  try {
    const stripe = Stripe(stripeSecretKey.value());
    event = stripe.webhooks.constructEvent(request.rawBody, request.headers['stripe-signature'], stripeWebhookSecret.value());
  } catch (error) {
    response.status(400).send(`Stripe webhook signature verification failed: ${error.message}`);
    return;
  }
  if (event.type === 'checkout.session.completed') {
    const session = event.data.object;
    const metadata = session.metadata || {};
    const submissionId = metadata.submissionId;
    const paymentId = metadata.paymentId;
    if (submissionId && paymentId && session.payment_status === 'paid') {
      const db = database();
      await database().runTransaction(async (transaction) => {
        const paymentRef = db.collection('payments').doc(paymentId);
        const submissionRef = db.collection('submissions').doc(submissionId);
        const paymentSnap = await transaction.get(paymentRef);
        if (paymentSnap.exists && paymentSnap.data().status === 'paid') return;
        transaction.set(paymentRef, { status: 'paid', providerPaymentIntentId: session.payment_intent || null, paidAt: FieldValue.serverTimestamp(), updatedAt: FieldValue.serverTimestamp() }, { merge: true });
        transaction.update(submissionRef, { status: 'submitted', paidAt: FieldValue.serverTimestamp(), stripeSessionId: session.id, updatedAt: FieldValue.serverTimestamp() });
      });
    }
  }
  response.json({ received: true });
});
