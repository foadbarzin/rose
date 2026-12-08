PRAGMA foreign_keys=ON;
-- Protect inventory from concurrent overspending at the database boundary.
CREATE TRIGGER IF NOT EXISTS clinic_inventory_no_negative_stock
BEFORE INSERT ON clinic_inventory_movements
WHEN NEW.movement_type IN ('consumption','adjustment_out','waste')
BEGIN
 SELECT CASE WHEN NEW.quantity > COALESCE((
  SELECT SUM(CASE WHEN movement_type IN ('receipt','adjustment_in','return') THEN quantity ELSE -quantity END)
  FROM clinic_inventory_movements WHERE batch_id=NEW.batch_id
 ),0) THEN RAISE(ABORT,'inventory stock insufficient') END;
END;
-- Protect invoice balances against concurrent overpayment.
CREATE TRIGGER IF NOT EXISTS clinic_payment_no_overpay
BEFORE INSERT ON clinic_payments
WHEN NEW.status='paid'
BEGIN
 SELECT CASE WHEN NEW.amount_rial + COALESCE((
  SELECT SUM(amount_rial) FROM clinic_payments WHERE invoice_id=NEW.invoice_id AND status='paid'
 ),0) > COALESCE((SELECT payable_rial FROM clinic_invoices WHERE id=NEW.invoice_id),0)
 THEN RAISE(ABORT,'payment exceeds invoice balance') END;
END;
