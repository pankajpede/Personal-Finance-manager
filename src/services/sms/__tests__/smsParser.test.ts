import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFinancialSms } from '../smsParser';

test('parses PRD debit UPI SMS example accurately in integer paise', () => {
  const parsed = parseFinancialSms({
    sender: 'AD-HDFCBK',
    body: 'Your A/c XX1234 is debited by INR 2,500. UPI payment to ABC Store. Available balance INR 45,000.',
    timestampMs: Date.parse('2026-12-14T10:00:00.000Z'),
  });

  assert.ok(parsed);
  assert.equal(parsed.detectedType, 'expense');
  assert.equal(parsed.amountPaise, 250000);
  assert.equal(parsed.accountLastFour, '1234');
  assert.equal(parsed.merchant, 'ABC Store');
  assert.equal(parsed.paymentMethod, 'upi');
  assert.equal(parsed.availableBalancePaise, 4500000);
});

test('parses credit SMS and extracts UTR reference ID', () => {
  const parsed = parseFinancialSms({
    sender: 'VM-ICICIB',
    body: 'Acct XX5678 credited with Rs. 85,000.50 on 14-Dec-26. Info: Salary NEFT. UTR: ICIC45678901. Avl Bal INR 1,25,000.50.',
    timestampMs: Date.parse('2026-12-14T09:00:00.000Z'),
  });

  assert.ok(parsed);
  assert.equal(parsed.detectedType, 'income');
  assert.equal(parsed.amountPaise, 8500050);
  assert.equal(parsed.accountLastFour, '5678');
  assert.equal(parsed.referenceId, 'ICIC45678901');
  assert.equal(parsed.availableBalancePaise, 12500050);
  assert.equal(parsed.paymentMethod, 'bank_transfer');
});

test('classifies reversal and failed transactions distinctly', () => {
  const reversal = parseFinancialSms({
    sender: 'AX-AXISBK',
    body: 'Refund of INR 499.00 credited back to Card ending 9012 for Swiggy.',
    timestampMs: Date.now(),
  });
  assert.equal(reversal?.detectedType, 'reversal');
  assert.equal(reversal?.amountPaise, 49900);
  assert.equal(reversal?.accountLastFour, '9012');

  const failed = parseFinancialSms({
    sender: 'VM-SBIINB',
    body: 'UPI transaction of Rs 1,200 on A/c XX4321 failed due to timeout. Ref No 65432198.',
    timestampMs: Date.now(),
  });
  assert.equal(failed?.detectedType, 'failed');
  assert.equal(failed?.referenceId, '65432198');
});

test('ignores OTPs, promotional SMS, and personal phone senders', () => {
  assert.equal(
    parseFinancialSms({
      sender: 'AD-HDFCBK',
      body: 'OTP is 482910 for INR 2,500 transaction on card XX1234. Do not share this OTP.',
      timestampMs: Date.now(),
    }),
    null,
  );

  assert.equal(
    parseFinancialSms({
      sender: 'JM-PROMO',
      body: 'Congratulations! Pre-approved personal loan up to INR 5,00,000. Apply now!',
      timestampMs: Date.now(),
    }),
    null,
  );

  assert.equal(
    parseFinancialSms({
      sender: '+919876543210',
      body: 'Paid Rs 500 for lunch today',
      timestampMs: Date.now(),
    }),
    null,
  );
});
