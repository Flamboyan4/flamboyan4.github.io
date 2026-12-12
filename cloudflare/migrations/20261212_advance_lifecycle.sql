-- Effective cash journal for native, reconciled Iuran advances.
-- due_on is the final permitted repayment day; recognition starts the next day.
-- Keep the original technical repayment journal and FK for audit.
CREATE VIEW IF NOT EXISTS bookkeeping_cash_transactions_recognized AS
WITH advance_at_deadline AS (
 SELECT a.id,a.payer_id,a.advanced_on,a.due_on,a.amount_rp,
   a.amount_rp-COALESCE(SUM(CASE WHEN r.status='aktif' AND r.repaid_on<=a.due_on THEN r.amount_rp ELSE 0 END),0) AS outstanding_at_deadline
 FROM bookkeeping_advances a
 LEFT JOIN bookkeeping_advance_repayments r ON r.advance_id=a.id
 WHERE substr(a.id,1,4)='adv_' AND a.description LIKE '[Periode %'
   AND a.status IN ('aktif','lunas') AND a.amount_rp>0
   AND date(a.advanced_on,'+14 days')=a.due_on
 GROUP BY a.id
 HAVING COALESCE(SUM(CASE WHEN r.status='aktif' THEN r.amount_rp ELSE 0 END),0)=a.reimbursed_rp
   AND a.reimbursed_rp BETWEEN 0 AND a.amount_rp
   AND NOT EXISTS (SELECT 1 FROM bookkeeping_advance_repayments rp LEFT JOIN bookkeeping_cash_transactions_posted c ON c.id=rp.cash_transaction_id WHERE rp.advance_id=a.id AND rp.status='aktif' AND (c.id IS NULL OR c.status<>'aktif' OR c.transaction_type<>'pelunasan_talangan' OR c.debit_rp<>0 OR c.credit_rp<>rp.amount_rp OR c.occurred_on<>rp.repaid_on))
   AND NOT EXISTS (SELECT 1 FROM bookkeeping_cash_transactions_posted c WHERE c.status='aktif' AND c.credit_rp>0 AND c.transaction_type<>'pelunasan_talangan' AND instr(COALESCE(c.note,''),a.id)>0 AND lower(COALESCE(c.category,'')) LIKE '%talangan%')
   AND SUM(CASE WHEN r.status='aktif' AND (r.amount_rp<=0 OR date(r.repaid_on) IS NULL OR r.repaid_on<a.advanced_on) THEN 1 ELSE 0 END)=0
), repayments AS (
 SELECT r.cash_transaction_id AS cash_id,r.repaid_on,r.amount_rp,a.due_on,a.outstanding_at_deadline
 FROM bookkeeping_advance_repayments r JOIN advance_at_deadline a ON a.id=r.advance_id
 WHERE r.status='aktif'
)
SELECT c.id,c.occurred_on,
 CASE WHEN r.cash_id IS NOT NULL AND r.repaid_on>r.due_on AND r.outstanding_at_deadline>0 THEN 'penggantian_talangan' ELSE c.transaction_type END AS transaction_type,
 CASE WHEN r.cash_id IS NOT NULL AND r.repaid_on>r.due_on AND r.outstanding_at_deadline>0 THEN 'Penggantian Talangan' ELSE c.category END AS category,
 CASE WHEN r.cash_id IS NOT NULL AND r.repaid_on>r.due_on AND r.outstanding_at_deadline>0 THEN c.credit_rp ELSE c.debit_rp END AS debit_rp,
 CASE WHEN r.cash_id IS NOT NULL AND r.repaid_on>r.due_on AND r.outstanding_at_deadline>0 THEN 0 ELSE c.credit_rp END AS credit_rp,
 c.status,c.note,c.payment_method,c.extra_note,c.source_payment_id,c.created_at,c.payer_id
FROM bookkeeping_cash_transactions_effective c
LEFT JOIN repayments r ON r.cash_id=c.id AND c.transaction_type='pelunasan_talangan'
 AND c.status='aktif' AND c.debit_rp=0 AND c.credit_rp=r.amount_rp AND c.occurred_on=r.repaid_on
WHERE r.cash_id IS NULL OR r.repaid_on>r.due_on
UNION ALL
SELECT 'advance-due:'||a.id,date(a.due_on,'+1 day'),'talangan_jatuh_tempo','Talangan Iuran',
 0,a.outstanding_at_deadline,'aktif','Talangan iuran melewati batas 14 hari','Cash',NULL,NULL,
 date(a.due_on,'+1 day')||' 00:00:00',a.payer_id
FROM advance_at_deadline a
WHERE a.outstanding_at_deadline>0 AND a.due_on<date('now','+7 hours');
