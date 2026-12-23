# 33. Business Logic Extraction Engine

Specification addendum v1.2 | Architectural decision

## 33.1 Responsibility

The Business Logic Extraction Engine shall recover supported business behavior from source code, including code where routing, decisions and persistence are mixed. It consumes AST and dependency analysis and produces evidence-linked behavior for the Canonical Model.

The engine shall identify conditions, calculations, function calls, data changes, execution order, branches, error outcomes and known side effects. Trace relevant calls across files where supported. Record unknown calls and incomplete paths explicitly.

## 33.2 Processing stages

1. Select the feature entry point and resolve reachable source elements.
2. Extract supported decisions, operations and data dependencies.
3. Assemble execution paths and link evidence.
4. Classify findings as Confirmed, Inferred or Unresolved.
5. Submit the model and material gaps for developer review.

## 33.3 Responsibility boundaries

The extractor produces evidence and behavior. The Behavioral Model stores the representation. The mapping and generation components consume approved model elements. The Validation Engine checks generated behavior using applicable tests.

Use deterministic analysis first. AI may propose interpretations for unresolved semantics. Keep proposals separate from confirmed findings until supported by evidence and reviewed where material.
