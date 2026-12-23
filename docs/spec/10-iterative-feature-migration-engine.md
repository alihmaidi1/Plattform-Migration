# 10. Iterative Feature Migration Engine

## 10.1 Main Principle

Migration occurs feature by feature. The developer reviews and approves each feature before the next feature begins.

## 10.2 Feature Migration Loop

```mermaid
flowchart TD
    A[Select Next Feature] --> B[Prepare Feature Context]
    B --> C[Analyze Feature]
    C --> D[Match Rules]
    D --> E[Governance Check]
    E --> F[Resolve Rules]
    F --> G[Resolve Dependencies]
    G --> H[Execute Transformations]
    H --> I[Generate Target Code]
    I --> J[Run Automated Validation]
    J --> K{Validation Passed?}
    K -->|No| L[Issue Analysis and Correction]
    L --> H
    K -->|Yes| M[Present Migration Result]
    M --> N[Developer Review]
    N --> O{Approved?}
    O -->|No| P[Feedback and Revision]
    P --> H
    O -->|Yes| Q[Create Checkpoint]
    Q --> R{More Features?}
    R -->|Yes| A
    R -->|No| S[Final Integration]
```

## 10.3 Steps

- Feature Context Preparation.
- Feature Analysis.
- Rule Matching.
- Rule Governance Check.
- Rule Resolution.
- Dependency Resolution.
- Rule Execution.
- AST Transformation.
- Code Generation.
- Automated Validation.
- User Review.
- Feedback Processing.
- Approval.
- Checkpoint Creation.

## 10.4 Developer Feedback

The developer can approve, reject, request modifications, change eligible rules, add project rules, clarify behavior, mark behavior unresolved, or request tests.

All feedback must be linked to the feature and migration version.

## 10.5 Feature Statuses

- Pending
- Analyzing
- WaitingForRules
- WaitingForInput
- Transforming
- Generating
- Validating
- ValidationFailed
- WaitingForReview
- RevisionRequired
- Approved
- Blocked
- Skipped
- RolledBack

State transitions must be validated by the Migration State Manager.
