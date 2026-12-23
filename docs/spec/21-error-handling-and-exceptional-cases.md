# 21. Error Handling and Exceptional Cases

| Scenario | Required Behavior |
| --- | --- |
| Unsupported source language | Stop affected analysis and report unsupported elements |
| Unknown framework version | Continue only where compatibility is established |
| Missing dependency | Mark affected elements unresolved |
| Ambiguous mapping | Request developer decision |
| Conflicting rules | Stop affected transformation |
| Forbidden override | Reject override |
| Missing source evidence | Mark result uncertain |
| AI unavailable | Continue deterministic work; block only dependent tasks |
| Invalid AI output | Reject and retry within limits or mark unresolved |
| AST parsing failure | Report affected files; continue only when safe |
| Code generation failure | Preserve previous checkpoint |
| Compilation failure | Report errors and prevent approval where required |
| Behavior mismatch | Mark validation failed or partially passed |
| Database incompatibility | Block unsafe database transformation |
| Target file conflict | Request resolution |
| Interrupted migration | Persist state and allow resume |
| Rollback conflict | Preserve user changes and request resolution |
| Unsupported library | Report alternatives or require custom implementation |
| Missing tests | Report reduced verification coverage |
| Circular dependencies | Detect and request resolution or use a supported strategy |

Fail safely rather than silently producing an unreliable migration.
