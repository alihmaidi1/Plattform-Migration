# 38. Agent Integration and Acceptance

## 38.1 Integration contract

A request should identify the project, feature, question, relevant evidence and expected response schema. A response should include the proposal, evidence references, uncertainty, limitations and suggested verification cases.

Use provider abstraction, timeouts, retry limits and usage tracking. Reject invalid output. When the provider is unavailable, continue deterministic work and mark dependent tasks unresolved.

## 38.2 Verification

Schema validation confirms structure. Evidence checks and tests assess the proposal. A valid response alone does not establish semantic correctness. Developers review material interpretations and approve features through the existing workflow.

## 38.3 Acceptance criteria

- A. Supported deterministic migrations run without an AI provider.
- B. A bounded semantic question produces a traceable proposal or an explicit unresolved result.
- C. Invalid proposals cannot bypass governance or approval.
- D. Usage and review decisions are recorded.
- E. Provider failure leaves migration state resumable.

## 38.4 Implementation sequence

Introduce the Business Logic Agent after the deterministic extraction path is working. Evaluate proposal usefulness and validation outcomes on representative features before adding Mapping or Validation Agents. Keep checkpoints and final approval under developer control.
