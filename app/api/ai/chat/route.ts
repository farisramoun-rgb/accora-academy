/**
 * Backwards-compatible alias for the tutor endpoint.
 *
 * The browser hook and older clients call `/api/ai/chat`; the implementation lives in
 * `/api/ai/tutor` so the metered, provider-neutral route has a single source of truth.
 */
export { POST } from "../tutor/route";
