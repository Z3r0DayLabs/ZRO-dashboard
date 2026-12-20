/* Decision v2 contract check. Presentation helper only: it decides whether the digest's
 * decision_support block belongs to this run and is a published v2 policy, and never
 * computes a signal itself. Used by dashboard-v4.js in the browser and in tests. */
(function (root) {
  "use strict";
  const SIGNALS = ["BUY", "STRONG_BUY", "SELL", "STRONG_SELL", "HOLD", "BUY_BLOCKED", "REVIEW_REQUIRED", "CONFIRMATION_PENDING", "SIGNAL_UNAVAILABLE"];
  function utcTime(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value)) return null;
    const parsed = Date.parse(value);
    if (!Number.isFinite(parsed)) return null;
    return new Date(parsed).toISOString().slice(0, 19) === value.slice(0, 19) ? parsed : null;
  }
  function view(digest) {
    const d = digest || {}, meta = d.meta || {}, value = d.decision_support;
    if (!value || value.schema_version !== 2) return { signal: "SIGNAL_UNAVAILABLE", missing: true, reason: "PRIMARY_V2_NOT_PUBLISHED" };
    const currentTime = utcTime(meta.run_time_iso_utc), resultTime = utcTime(value.captured_at_iso_utc);
    const attempt = meta.github_workflow_run_attempt ?? 1, resultAttempt = value.run_attempt ?? 1;
    if (typeof value.run_id !== "string" || !value.run_id.trim() || value.run_id !== meta.run_id || currentTime === null || currentTime !== resultTime
        || !Number.isInteger(attempt) || attempt < 1 || attempt !== resultAttempt)
      return { signal: "SIGNAL_UNAVAILABLE", missing: true, reason: "PRIMARY_RUN_MISMATCH", error_reason: value.error_reason };
    // The tracker versions its decision policy (thresholds, confirmation rules) without
    // changing the published v2 structure, so any zro_decision_v2_* policy is rendered as published.
    const policy = value.policy_id;
    if (typeof policy !== "string" || !/^zro_decision_v2_[A-Za-z0-9_]+$/.test(policy))
      return { signal: "SIGNAL_UNAVAILABLE", missing: true, reason: "PRIMARY_POLICY_UNSUPPORTED", error_reason: value.error_reason };
    return Object.assign({}, value, { signal: SIGNALS.includes(value.signal) ? value.signal : "SIGNAL_UNAVAILABLE", missing: false });
  }
  const api = { view, utcTime, SIGNALS };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.ZroDecisionSupportUI = api;
})(typeof window !== "undefined" ? window : globalThis);
