# 32. Implementation and Acceptance

## 32.1 Integration with development phases

Phase 2 adds supported behavior extraction to TypeScript and Express analysis, including dependency links and explicit gaps. Phase 3 extends the Canonical Model with versioned behavior evidence. Phase 4 consumes supported behavior through mapping rules.

Phase 5 generates target components from approved canonical elements. Phase 6 tracks unresolved issues and review decisions per feature. Phase 7 adds characterization and differential validation where the test environment permits. Phase 8 handles structured AI proposals.

## 32.2 Acceptance criteria

- A. Given a supported Express handler with mixed responsibilities, identify its route, relevant branches, data operations and response outcomes with source references.

- B. Given a shared helper or unresolved dynamic call, preserve the known dependency and report the missing evidence. Do not fabricate a behavior or silently omit it.

- C. Given supported test scenarios, compare source and target outcomes and report mismatches and untested behavior. Preserve the source and database schema.

- D. Given a feature with material unresolved behavior, prevent approval until the issue is resolved or the developer explicitly documents an accepted limitation. Persist the decision and resume state.

## 32.3 MVP boundary

Support only documented TypeScript and Express patterns. Record unsupported constructs and stop affected transformations when reliable preservation cannot be established. Broader runtime instrumentation and automatic restructuring remain future extensions.
