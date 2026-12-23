# 3. Product Architecture Overview

## 3.1 High-Level Workflow

```mermaid
flowchart TD
    A[Source Project] --> B[Project Discovery]
    B --> C[Source Analysis]
    C --> D[Canonical Model Builder]
    D --> E[Canonical Model]
    E --> F[Target Configuration]
    F --> G[Rule Configuration]
    G --> H[Target Architecture Preparation]
    H --> I[Migration Planner]
    I --> J[Feature Migration Engine]
    J --> K[Code Generation]
    K --> L[Validation Engine]
    L --> M{Validation Result}
    M -->|Passed| N[User Review]
    M -->|Failed| O[Issue Resolution]
    O --> J
    N -->|Approved| P[Checkpoint]
    N -->|Rejected| O
    P --> Q{More Features?}
    Q -->|Yes| J
    Q -->|No| R[Final Integration]
    R --> S[Final Validation]
    S --> T[Migration Delivery]
```

## 3.2 Main Components

- Project Scanner
- Project Discovery Engine
- Source Analysis Engine
- Language Parser Providers
- AST Analysis Providers
- Dependency Analyzer
- Architecture Analyzer
- Business Logic Analyzer
- Database Schema Analyzer
- API Contract Analyzer
- Canonical Model Builder
- Canonical Model Repository
- Target Configuration Manager
- Target Architecture Manager
- Rule Repository
- Rule Definition Parser
- Rule Matcher
- Rule Governance Manager
- Rule Resolver
- Rule Dependency Resolver
- Rule Execution Engine
- AST Transformation Providers
- Template Engine
- Code Generator
- Migration Planner
- Feature Migration Orchestrator
- AI Reasoning Service
- Validation Engine
- Test Generation and Execution Services
- Migration State Manager
- Checkpoint and Rollback Manager
- Audit and Reporting Module
- CLI
- Optional MCP Adapter

Each component must have a clear responsibility and communicate through defined interfaces.
