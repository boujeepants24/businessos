# Freight Exception Desk

An offline, rule-based portfolio prototype for dispatcher review. Open [index.html](index.html) in a browser. The example messages and load are synthetic. It uses no services, keys, or model calls; it does not send SMS or email.

1. Triage **Confirmed delay** and check that the draft preserves the timezone. Approve it, then replay the message. The same case reopens without another approval.
2. Try **Missing ETA** and **Conflicting ETAs**. Neither case should produce a draft or permit approval.
3. Inspect the decision and original source text side by side in the review panel.

The browser holds one sample load and keeps the audit in memory; refresh resets it. Replay deduplication normalizes whitespace and case, not provider event IDs. A production version would use durable provider event IDs, cross-load routing and a separate authorized send step.

Run the interface regression tests: `node --test freight-exception-desk/index.test.cjs` from the repository root.
