# 36. AI Agent Architecture

Specification addendum v1.3 | Architectural decision

## 36.1 Deterministic-first operation

The core migration engine owns analysis, rule execution, validation, migration state and approval. Use deterministic providers for supported patterns. Invoke an AI agent when a specific semantic question remains unresolved or a proposal is needed.

Agents return structured proposals with source references, reasoning summaries, uncertainty and suggested tests. Validate their output against schemas, available evidence and applicable rules. Material ambiguity requires developer review.

## 36.2 Initial agent

Begin with one Business Logic Agent. Give it a bounded feature context, relevant source evidence and the unresolved question. It may propose business rules, execution steps and test cases. Unsupported interpretations remain Inferred or Unresolved.

Behavioral modeling can initially be a task of the same agent. Split it into a separate agent only when distinct responsibilities or context requirements justify the change.

## 36.3 Optional specialized roles

A Mapping Agent may propose mapping rules and examples. A Validation Agent may explain observed differences and suggest additional tests. Both are future options based on measured need. The rule engine and test runner retain responsibility for execution and verification.
