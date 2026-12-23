# 35. MVP Scope and Validation

## 35.1 Supported behavior

Initially support documented patterns for conditions and branches, simple calculations, traceable function calls, input validation, CRUD operations, error handling and known side effects. Declare supported patterns and limitations in the migration adapter.

Unsupported dynamic behavior, ambiguous calls or incomplete evidence shall be marked unresolved. Block approval of materially affected features until resolved or an explicit limitation is accepted and recorded by the developer.

## 35.2 Validation

Use characterization tests when an isolated test environment is available. Compare source and target outcomes for supported scenarios, including boundary values, error paths and relevant side effects. Report coverage and untested behavior.

For a rule using total > 1000, include values below, at and above 1000. Verify other conditions and the ordering of subsequent operations. Passing these cases provides evidence for the tested scenarios.

## 35.3 Acceptance criteria

- A. Extract a supported mixed-responsibility handler into linked decisions, operations and outcomes.
- B. Preserve source evidence and report unresolved calls.
- C. Generate supported target behavior from approved model elements.
- D. Detect differences in tested outcomes and retain review decisions and checkpoints.

## 35.4 Delivery integration

Extend source analysis and Canonical Model phases with extraction and behavior schemas. Connect mapping, generation and validation to these schemas. Continue feature-by-feature approval and resumable state management.
