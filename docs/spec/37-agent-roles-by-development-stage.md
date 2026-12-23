# 37. Agent Roles by Development Stage

## 37.1 Where assistance may help

Foundation: no agent required. Discovery and source analysis: optional interpretation of unclear structure or references. Behavioral modeling and canonical modeling: propose structured representations for ambiguous findings.

Business logic extraction: primary agent use for semantic questions across related code. Mapping: propose missing rules. Generation: propose solutions for unsupported patterns. Validation: explain differences and suggest tests. Orchestration and integration: optional summaries and failure analysis.

These roles describe tasks. They do not require a separate running agent for every phase. Start with deterministic capabilities and introduce additional agent roles based on observed gaps.

## 37.2 Decision flow

1. Analyze the source using deterministic providers.
2. Check evidence and supported rules.
3. If a material question remains, request a bounded agent proposal.
4. Validate the response.
5. Present material uncertainty to the developer.
6. Apply only eligible, approved changes through the core engine.

## 37.3 Agent boundaries

Agents shall not approve features, bypass core rules, change the original source or directly modify migration state. Avoid sending secrets or unnecessary source content to providers. Record requests, proposal references, model identity, usage and outcomes without exposing sensitive data.
