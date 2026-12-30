import { useCallback, useRef, useState } from 'react';
import { requestData, toLocalDateTime } from '../../services/eventWorkspaceApi';
import { dateLabel, Feedback, Loading, money, useLoad, useMutation } from './shared';

const emptyForm = { amount: '', reason: '', date: '' };
const refundLabels = { PENDING: 'waiting', SUCCEEDED: 'received', FAILED: 'failed', CANCELLED: 'cancelled' };
const now = () => toLocalDateTime(new Date());
const newKey = () => window.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`;

function isoDate(value) {
  const date = new Date(value);
  if (!value || !Number.isFinite(+date)) throw new Error('Enter a valid date and time.');
  return date.toISOString();
}

export default function ExpensePayments({ path, expense, onChange, onClose }) {
  const base = `${path}/expenses/${expense.id}/payments`;
  const loader = useCallback(() => requestData(base), [base]);
  const state = useLoad(loader, base);
  const action = useMutation();
  const pendingKey = useRef(null);
  const [payment, setPayment] = useState(() => ({ amount: '', date: now() }));
  const [task, setTask] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const ledger = state.data;
  const active = ledger?.status === 'ACTIVE';

  // Sending the same operation again must reuse its key, so a retry is never recorded twice.
  async function record(url, body, message) {
    const signature = JSON.stringify([url, body]);
    if (pendingKey.current?.signature !== signature) pendingKey.current = { signature, key: newKey() };
    const saved = await action.run(() => requestData(url, { method: 'POST', body: { ...body, idempotencyKey: pendingKey.current.key } }), message);
    if (saved) pendingKey.current = null;
    return saved;
  }

  function finish() {
    setTask(null);
    setForm(emptyForm);
    state.refresh();
    onChange?.();
  }

  function open(type, item, refund) {
    setTask({ type, item, refund });
    setForm({ ...emptyForm, date: now() });
  }

  async function addPayment(e) {
    e.preventDefault();
    const saved = await record(base, { amount: payment.amount, paidAt: isoDate(payment.date) }, 'Payment recorded.');
    if (saved) { setPayment({ amount: '', date: now() }); finish(); }
  }

  async function closeRefund(item, refund, status, date) {
    const saved = await action.run(() => requestData(`${base}/${item.id}/refunds/${refund.id}`, {
      method: 'PATCH', body: status === 'SUCCEEDED' ? { status, refundedAt: isoDate(date) } : { status }
    }), 'Refund updated.');
    if (saved) finish();
  }

  async function submitTask(e) {
    e.preventDefault();
    const { type, item, refund } = task;
    if (type === 'receive') { await closeRefund(item, refund, 'SUCCEEDED', form.date); return; }
    const saved = type === 'refund'
      ? await record(`${base}/${item.id}/refunds`, { amount: form.amount, reason: form.reason.trim() }, 'Refund recorded. Mark it as received when the money arrives.')
      : await record(`${base}/${item.id}/adjustments`, { amountDelta: form.amount, reason: form.reason.trim() }, 'Correction recorded.');
    if (saved) finish();
  }

  const taskTitle = { refund: 'Record a refund', correct: 'Correct the amount', receive: 'Refund received' }[task?.type];

  return <section className="gather-integrated-panel" aria-label={`Payments for ${expense.description}`}>
    <h2>Payments: {expense.description}</h2>
    <p className="gi-note">This is your own record. Gather does not send or collect this money.</p>
    <Loading state={state} /><Feedback action={action} />
    {ledger && <>
      <div className="gather-integrated-grid"><p>Expense: <strong>{money(ledger.expenseAmount, ledger.currency)}</strong></p><p>Paid: <strong>{money(ledger.paid, ledger.currency)}</strong></p><p>Still to pay: <strong>{money(ledger.outstandingAmount, ledger.currency)}</strong></p></div>
      {active && Number(ledger.outstandingAmount) > 0 && <form onSubmit={addPayment}><div className="gather-integrated-grid">
        <label>Amount paid ({ledger.currency})<input type="number" required min="0.01" step="0.01" max={ledger.outstandingAmount} value={payment.amount} onChange={e => setPayment(old => ({ ...old, amount: e.target.value }))} /></label>
        <label>Payment date and time<input type="datetime-local" required value={payment.date} onChange={e => setPayment(old => ({ ...old, date: e.target.value }))} /></label>
      </div><div className="gather-integrated-actions"><button className="gi-primary" disabled={action.busy}>Record payment</button></div></form>}
      <ul className="gather-integrated-list">{ledger.payments.map(item => <li key={item.id}><div>
        <strong>{money(item.adjustedAmount, item.currency)}</strong><p>{dateLabel(item.paidAt)}</p>
        {item.adjustments.map(change => <p key={change.id}>Correction {Number(change.amountDelta) > 0 ? '+' : '−'}{money(Math.abs(change.amountDelta), item.currency)}: {change.reason}</p>)}
        {item.refunds.map(refund => <div key={refund.id}><p>Refund {money(refund.amount, item.currency)}, {refundLabels[refund.status] || refund.status}: {refund.reason}</p>
          {active && refund.status === 'PENDING' && <div className="gather-integrated-actions">
            <button type="button" disabled={action.busy} onClick={() => open('receive', item, refund)}>Refund received</button>
            <button type="button" disabled={action.busy} onClick={() => closeRefund(item, refund, 'FAILED')}>Refund failed</button>
            <button type="button" disabled={action.busy} onClick={() => closeRefund(item, refund, 'CANCELLED')}>Cancel refund</button>
          </div>}</div>)}
      </div>{active && <div className="gather-integrated-actions">
        {Number(item.refundableAmount) > 0 && <button type="button" disabled={action.busy} onClick={() => open('refund', item)}>Record refund</button>}
        <button type="button" disabled={action.busy} onClick={() => open('correct', item)}>Correct amount</button>
      </div>}</li>)}{!ledger.payments.length && <li>No payments recorded yet.</li>}</ul>
      {task && <form onSubmit={submitTask}><h3>{taskTitle}</h3><div className="gather-integrated-grid">
        {task.type === 'receive' ? <label>Date and time received<input type="datetime-local" required value={form.date} onChange={e => setForm(old => ({ ...old, date: e.target.value }))} /></label> : <>
          <label>{task.type === 'refund' ? 'Refund amount' : 'Change in amount (use a minus sign to reduce it)'}<input type="number" required step="0.01" {...(task.type === 'refund' ? { min: '0.01', max: task.item.refundableAmount } : {})} value={form.amount} onChange={e => setForm(old => ({ ...old, amount: e.target.value }))} /></label>
          <label>Reason<input required maxLength={1000} value={form.reason} onChange={e => setForm(old => ({ ...old, reason: e.target.value }))} /></label></>}
      </div><div className="gather-integrated-actions"><button className="gi-primary" disabled={action.busy}>Save</button><button type="button" onClick={() => setTask(null)}>Cancel</button></div></form>}
    </>}
    <div className="gather-integrated-actions"><button type="button" onClick={onClose}>Close payments</button></div>
  </section>;
}
