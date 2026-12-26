# Specification index

The text of the Universal Software Migration Platform specification, v1.4, with
one file per section. `section 13.3` is in the file that starts with `13-`.
Read only the sections a task needs.

- The wording is unchanged from the PDF. Only the layout differs: headings,
  lists, tables and indentation in examples.
- These files are the baseline. Do not edit them to match the code. Record a
  deviation in [decisions.md](../decisions.md).
- The release order of `releases/` and of sections 39 and 40, and the commands of section 18, are older than the
  current plan. The [roadmap](../roadmap.md) and D-041 count.
- The PDF has no section 41. Its place holds the release pages, which are in
  `releases/`.
- The later sections refine the earlier ones. Sections 39 to 43 say how
  to build it in steps; sections 1 to 38 describe the full product.

## What to read

| Task | Read |
| --- | --- |
| Any feature | The release in the [roadmap](../roadmap.md), then sections 26 and 42 |
| Source analysis | Sections 4, 29 and 30 |
| C# generation | Section 11 |
| Tests and comparison with the source | Sections 13, 31 and 43 |
| CLI commands | Section 18 |
| Errors and unsupported input | Sections 19 and 21 |

## Baseline (v1.0)

- [1. Project Overview](01-project-overview.md)
- [2. Initial MVP Scope](02-initial-mvp-scope.md)
- [3. Product Architecture Overview](03-product-architecture-overview.md)
- [4. Project Discovery & Understanding](04-project-discovery-and-understanding.md)
- [5. Universal Software Model (Canonical Model)](05-universal-software-model-canonical-model.md)
- [6. Target Configuration](06-target-configuration.md)
- [7. Rule-Based Mapping Engine](07-rule-based-mapping-engine.md)
- [8. AI Integration Strategy](08-ai-integration-strategy.md)
- [9. Migration Planning Engine](09-migration-planning-engine.md)
- [10. Iterative Feature Migration Engine](10-iterative-feature-migration-engine.md)
- [11. Code Transformation and Generation](11-code-transformation-and-generation.md)
- [12. Database and Data Preservation](12-database-and-data-preservation.md)
- [13. Validation and Testing Engine](13-validation-and-testing-engine.md)
- [14. Migration State, Checkpoints, and Rollback](14-migration-state-checkpoints-and-rollback.md)
- [15. Reporting and Audit](15-reporting-and-audit.md)
- [16. Extensibility and Plugin Architecture](16-extensibility-and-plugin-architecture.md)
- [17. MCP Integration](17-mcp-integration.md)
- [18. CLI Requirements](18-cli-requirements.md)
- [19. Security and Safety Requirements](19-security-and-safety-requirements.md)
- [20. Non-Functional Requirements](20-non-functional-requirements.md)
- [21. Error Handling and Exceptional Cases](21-error-handling-and-exceptional-cases.md)
- [22. Complete Feature Migration Example](22-complete-feature-migration-example.md)
- [23. Development Phases](23-development-phases.md)
- [24. MVP Acceptance Criteria](24-mvp-acceptance-criteria.md)
- [25. Technology Stack and Implementation Decisions](25-technology-stack-and-implementation-decisions.md)
- [26. Architecture Invariants](26-architecture-invariants.md)
- [27. Final Product Vision](27-final-product-vision.md)
- [28. Instructions for the Next Development Session](28-instructions-for-the-next-development-session.md)

## Unstructured source projects (v1.1)

- [29. Handling Unstructured Source Projects](29-handling-unstructured-source-projects.md)
- [30. Behavior Extraction](30-behavior-extraction.md)
- [31. Verification and Human Review](31-verification-and-human-review.md)
- [32. Implementation and Acceptance](32-implementation-and-acceptance.md)

## Business logic and behavior (v1.2)

- [33. Business Logic Extraction Engine](33-business-logic-extraction-engine.md)
- [34. Behavioral Model](34-behavioral-model.md)
- [35. MVP Scope and Validation](35-mvp-scope-and-validation.md)

## AI agents (v1.3)

- [36. AI Agent Architecture](36-ai-agent-architecture.md)
- [37. Agent Roles by Development Stage](37-agent-roles-by-development-stage.md)
- [38. Agent Integration and Acceptance](38-agent-integration-and-acceptance.md)

## Roadmap and process (v1.4)

- [39. Agile Release Roadmap](39-agile-release-roadmap.md)
- [40. Release Schedule](40-release-schedule.md)
- [42. Agile Working Process](42-agile-working-process.md)
- [43. Repository and Test Fixtures](43-repository-and-test-fixtures.md)

## Releases (v1.4)

- [V0.1 - First conversion](releases/v0.1.md)
- [V0.2 - Basic CRUD](releases/v0.2.md)
- [V0.3 - Organized target projects](releases/v0.3.md)
- [V0.4 - Initial Behavioral Model](releases/v0.4.md)
- [V0.5 - Business Logic Extraction Engine](releases/v0.5.md)
- [V0.6 - Database support](releases/v0.6.md)
- [V0.7 - Richer behavior](releases/v0.7.md)
- [V0.8 - Rule-based mapping](releases/v0.8.md)
- [V0.9 - Validation engine](releases/v0.9.md)
- [V1.0 - Stable initial MVP](releases/v1.0.md)
- [V1.1 - Business Logic Agent](releases/v1.1.md)
- [V1.2 - AI test suggestions](releases/v1.2.md)
- [V1.3 - Mapping Agent](releases/v1.3.md)
- [V1.4 - Validation Agent](releases/v1.4.md)
- [V1.5 - Multi-feature workflow](releases/v1.5.md)
- [V1.6 - Middleware patterns](releases/v1.6.md)
- [V1.7 - Transaction patterns](releases/v1.7.md)
- [V1.8 - Larger projects](releases/v1.8.md)
- [V2.0 - Additional migration path](releases/v2.0.md)
