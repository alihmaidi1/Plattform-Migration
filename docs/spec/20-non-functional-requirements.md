# 20. Non-Functional Requirements

- Modularity: independently testable and replaceable subsystems.
- Extensibility: new technologies through providers and migration adapters.
- Reliability: failed transformations must not corrupt completed work or the source.
- Traceability: generated components link to source elements, Canonical Model elements, rules, and generator/template versions.
- Reproducibility: same inputs/configuration/model/rules should yield consistent output where execution is deterministic.
- Performance: incremental analysis and migration; avoid repeated full-project analysis for each feature.
- Observability: structured logs, traces, rule execution records, errors, AI usage metrics, and migration progress.
