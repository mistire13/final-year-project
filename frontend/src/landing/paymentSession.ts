// Cancellation is only offered before a receipt is submitted. The server rechecks this atomically.
export function canCancelPaymentSession(session: { status: string; payment_reference?: string | null } | null | undefined): boolean {
  return !!session && session.status === 'pending' && !session.payment_reference;
}
