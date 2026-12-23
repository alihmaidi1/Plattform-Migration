# 28. Instructions for the Next Development Session

This document is the baseline specification. The next development session must treat its decisions and invariants as established requirements.

Do not restart product-definition discussions or replace the core architecture without identifying a concrete technical contradiction.

Next tasks:

- Review the specification for implementation readiness.
- Define detailed Core Architecture.
- Select the implementation technology stack.
- Define module boundaries and interfaces.
- Define repository and persistence structures.
- Design the Canonical Model schema in detail.
- Define the Rule Definition DSL and execution contracts.
- Define Migration State and Checkpoint data models.
- Create the initial repository structure.
- Begin incremental implementation with tests for every core subsystem.

When a decision is already defined here, preserve it. When a technical detail is intentionally open, choose a reasonable approach consistent with the architecture and document it.

Do not expand MVP scope without clear justification.

Initial migration target: Express.js + TypeScript → ASP.NET Core + C#

Migration strategy: Preserve

Execution interface: CLI

Central design: Canonical Model + Rule-Based Mapping Engine + Deterministic-First AI Assistance + Feature-by-Feature Human Approval.
