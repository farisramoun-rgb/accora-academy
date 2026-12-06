/** At or below this amount a support agent's refund executes immediately; above it, the refund
 *  queues as a `RefundRequest` for an admin to approve. Client-safe (no server imports) so it can
 *  be shared between services/support-actions.service.ts and admin/support UI copy. */
export const REFUND_AUTO_APPROVE_THRESHOLD_CENTS = 5000;
