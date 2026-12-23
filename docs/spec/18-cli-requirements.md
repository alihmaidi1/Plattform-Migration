# 18. CLI Requirements

The MVP begins with a CLI. Illustrative commands:

```text
migration init
migration analyze
migration overview
migration canonical inspect
migration target configure
migration rules list
migration rules inspect
migration rules validate
migration rules test
migration plan
migration feature list
migration feature migrate students
migration feature approve students
migration validate
migration report
migration resume
migration rollback
```

Exact syntax may be refined during implementation.

The CLI must support interactive workflows, safe non-interactive automation, progress indicators, structured errors, detailed logs, resume, reports, and explicit approval commands.
