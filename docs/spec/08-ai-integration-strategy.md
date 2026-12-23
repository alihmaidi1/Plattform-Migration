# 8. AI Integration Strategy

## 8.1 Main Principle

AI is a Semantic Problem Solver, Not the Migration Engine.

The engine performs deterministic work whenever possible.

## 8.2 Deterministic Responsibilities

Primarily conventional tooling:

- File scanning.
- AST parsing.
- Dependency extraction.
- Framework detection.
- Architecture detection.
- Database schema extraction.
- Rule matching and execution.
- AST transformation.
- Template rendering.
- Code generation.
- Static analysis.
- Build execution.
- Automated testing.

## 8.3 AI Responsibilities

AI may assist with:

- Complex or implicit business logic.
- Unfamiliar coding patterns.
- Mapping when no rule exists.
- Semantic gap analysis.
- Unclear execution behavior.
- Suggestions for custom rules.
- Test failure explanations.
- Proposed corrections for unresolved issues.

AI output is a proposal until validated.

## 8.4 AI Decision Flow

```mermaid
flowchart TD
    A[Analyze Source Element] --> B{Known Pattern?}
    B -->|Yes| C[Apply Deterministic Rule]
    B -->|No| D[Check Semantic Complexity]
    D --> E{AI Required?}
    E -->|No| F[Mark Unresolved]
    E -->|Yes| G[Request AI Analysis]
    G --> H[Receive Structured Proposal]
    H --> I[Validate Proposal]
    I --> J{Evidence Sufficient?}
    J -->|Yes| K[Developer Review or Policy Approval]
    J -->|No| F
    K --> L[Apply Eligible Rule]
```

AI integration requirements:

- Structured output.
- Explicit uncertainty.
- Source references.
- Explanation of proposal.
- Confidence indicators.
- Token and cost tracking.
- Retry limits and timeouts.
- Safe caching where appropriate.
- Human approval.

## 8.5 AI Usage Target

Initial architectural target, not a measured statistic:

| Work Type | Target Share |
| --- | --- |
| Deterministic Engine | 80–90% |
| AI-Assisted Work | 10–20% |

Measure during development:

- AI calls and tokens per feature.
- AI cost per feature.
- Percentage of transformations completed without AI.
- AI proposal acceptance rate.
- Human intervention rate.
- Validation success rate.

The goal is to reduce unnecessary AI usage without sacrificing correctness.
