// Zamówienie, które może jeszcze przynieść Zeni tej postaci. Porzucony koszyk zwalnia zdarzenie
// „expired”, a gdy ono nie dojdzie, sam czas; „pending” czeka na wynik z banku.
export const openPaymentSql="SELECT 1 FROM payment_orders WHERE character_id=$1 AND (status='pending' OR status='created' AND created_at>now()-interval '1 hour')";
