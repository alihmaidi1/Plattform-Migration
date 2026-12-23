# 14. Migration State, Checkpoints, and Rollback

## 14.1 State Management

Persist migration progress so the process can stop and resume without unnecessarily repeating completed work.

Track:

- Project and migration IDs.
- Source snapshot or fingerprint.
- Target configuration.
- Canonical Model version.
- Rule set version.
- Feature and task statuses.
- Generated files.
- Validation results.
- Developer feedback and approval history.
- Checkpoints.

## 14.2 Checkpoints

Create a checkpoint after each approved feature.

Example:

```text
Migration M001

Checkpoint 1:
- Authentication: Approved

Checkpoint 2:
- Students: Approved

Checkpoint 3:
- Teachers: Pending
```

## 14.3 Rollback

Rollback generated target changes to a known checkpoint. Never modify the original source.

Distinguish generated files, modified generated files, user-modified files, and external resources.

User changes must not be silently discarded. If the working target diverges from a checkpoint, detect the conflict and request resolution.

## 14.4 Reproducibility

Record versions of the platform, parser providers, rule set, target templates, Canonical Model schema, and relevant configuration.
