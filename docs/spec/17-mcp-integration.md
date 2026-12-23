# 17. MCP Integration

## 17.1 Role

Model Context Protocol (MCP) is an optional integration interface, not a required migration stage. The platform must work independently through CLI and internal APIs.

## 17.2 Architecture

```mermaid
flowchart TD
    A[AI Client] --> B[MCP Server]
    B --> C[Migration Platform API]
    C --> D[Core Migration Engine]
    D --> E[Project Analysis]
    D --> F[Rule Engine]
    D --> G[Migration Engine]
    D --> H[Validation Engine]
```

The AI client must not bypass the core platform.

## 17.3 Proposed MCP Tools

Read-oriented:

- analyze_project
- get_project_overview
- get_source_architecture
- get_canonical_model
- list_features
- list_mapping_rules
- inspect_rule
- get_migration_status
- get_validation_report
- get_migration_history

Controlled write/action:

- validate_rule
- create_custom_rule
- preview_migration
- migrate_feature
- approve_feature
- reject_feature
- get_checkpoint
- rollback_migration

## 17.4 MCP Security

Separate read and write operations. Require explicit authorization for destructive actions. MCP cannot bypass Core Rules, modify the original source, or silently approve migration steps. Audit all actions and limit permissions by project and operation.
