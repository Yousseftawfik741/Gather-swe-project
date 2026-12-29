const { Client } = require('pg');
const assert = require('node:assert/strict');

async function main() {
  const [paymentId, orderId, confirmation] = process.argv.slice(2);
  assert.match(paymentId || '', /^[a-f0-9-]{36}$/i, 'Supply the payment UUID and Paymob order ID');
  assert.match(orderId || '', /^[0-9]+$/, 'Supply the Paymob order ID');
  assert(process.env.DATABASE_URL, 'DATABASE_URL is required');
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  try {
    await db.query('BEGIN');
    const { rows } = await db.query(`
      SELECT id, "bookingId", "providerOrderId", amount, currency, "createdAt", "updatedAt"
      FROM "Payment"
      WHERE id = $1 AND "providerOrderId" = $2 AND provider = 'PAYMOB'
        AND status = 'PENDING' AND "paidAt" IS NULL AND "providerTransactionId" IS NULL
        AND "createdAt" < now() - interval '24 hours'
      FOR UPDATE`, [paymentId, orderId]);
    assert.equal(rows.length, 1, 'No matching unresolved order older than 24 hours');
    console.table(rows);
    if (confirmation !== 'VERIFIED_EXPIRED_UNPAID_' + orderId) {
      console.log('Preview only. Verify in Paymob that the order is closed, cannot accept payments and has no successful, pending or authorized transactions.');
      console.log('Only after verification, repeat with a third argument: VERIFIED_EXPIRED_UNPAID_' + orderId);
      await db.query('ROLLBACK');
      return;
    }
    const result = await db.query(`
      UPDATE "Payment" SET status = 'CANCELLED', "updatedAt" = now(),
        "failureReason" = 'Operator verified expired and unpaid Paymob order'
      WHERE id = $1 AND status = 'PENDING' AND "providerOrderId" = $2`, [paymentId, orderId]);
    assert.equal(result.rowCount, 1);
    await db.query('COMMIT');
    console.log('Closed expired checkout. Refresh the booking to retry.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    await db.end();
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
