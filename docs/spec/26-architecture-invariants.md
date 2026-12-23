# 26. Architecture Invariants

These requirements must remain true throughout implementation:

- Original source is Read Only.
- Canonical Model is independent of source and target frameworks.
- Source Model, Canonical Model, Target Model, and Migration Plan Model are separate.
- Rule Engine is independent of individual migration paths.
- Target Architecture Configuration is separate from Mapping Rules.
- Rule governance is separate from rule priority.
- Core safety invariants cannot be overridden.
- Rule definitions are separate from transformation implementations.
- AST transformations are preferred over text replacement for structural changes.
- Templates are used for repeatable code generation.
- AI is an assistant, not the primary migration engine.
- AI proposals must be validated.
- Uncertainty must be explicit.
- Database is preserved in the MVP.
- Migration is feature by feature.
- Developer approval is required before proceeding to the next feature.
- Important operations are traceable.
- Migration progress is resumable.
- Rollback protects user changes.
- Future migration paths are added through providers and adapters.
