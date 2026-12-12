-- Read-only cash recognition rule for Iuran Bulanan and Kebersihan advances.
-- The repayment record and its technical cash link remain intact for audit.
-- Before due_on (14-day hold), a verified repayment is not a Kas Lorong expense.
CREATE VIEW IF NOT EXISTS bookkeeping_cash_transactions_effective AS
SELECT c.* FROM bookkeeping_cash_transactions_posted c
WHERE NOT (
  c.transaction_type='pelunasan_talangan'
  AND c.status='aktif'
  AND c.debit_rp=0
  AND c.credit_rp>0
  AND EXISTS (
    SELECT 1
    FROM bookkeeping_advance_repayments r
    JOIN bookkeeping_advances a ON a.id=r.advance_id
    WHERE r.cash_transaction_id=c.id
      AND r.status='aktif'
      AND a.status IN ('aktif','lunas')
      AND a.description LIKE '[Periode %'
      AND date(a.due_on) IS NOT NULL
      AND r.repaid_on>=a.advanced_on
      AND r.repaid_on<a.due_on
      AND r.repaid_on=c.occurred_on
      AND r.amount_rp=c.credit_rp
  )
);
