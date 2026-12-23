# 2. Initial MVP Scope

| Property | MVP Decision |
| --- | --- |
| Source Framework | Express.js |
| Source Language | TypeScript |
| Target Framework | ASP.NET Core |
| Target Language | C# |
| Migration Strategy | Preserve |
| Interface | CLI First |
| Database Engine | Preserve existing engine |
| Database Schema | Preserve |
| Database Data | Preserve |
| Source Project | Read Only |
| Working Environment | Separate Working Copy |
| Migration Granularity | Feature by Feature |
| Approval | Required before next feature |
| AI Strategy | Deterministic-First, AI-Assisted |

## 2.1 Preserve Strategy

The MVP preserves:

- Business logic and business rules.
- API contracts and request/response behavior.
- Database schema, engine, and existing data.
- Important execution order.
- Error handling.
- Authentication and authorization behavior.
- External integrations where technically possible.

The target architecture may differ from the source architecture, but externally observable behavior should remain equivalent. The platform must not silently change schemas, remove functionality, alter API contracts, or modify business rules. Any necessary deviation must be documented and approved.

## 2.2 Source Isolation

- Read the original project.
- Create a separate working copy.
- Analyze the source.
- Perform migration in the target workspace.
- Keep source files unchanged.
- Track all generated and modified target files.

The original source is Read Only.
