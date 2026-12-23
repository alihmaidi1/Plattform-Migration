# 30. Behavior Extraction

## 30.1 Extraction pipeline

1. Identify a feature entry point, such as an HTTP route.
2. Resolve reachable functions and relevant dependencies.
3. Extract supported conditions, operations and outcomes.
4. Link each finding to source evidence.
5. Build or update the Canonical Model.
6. Present gaps for review.

The extraction provider shall distinguish observed syntax from inferred business meaning. It shall preserve meaningful order, branching, early returns, asynchronous sequencing, transactions and side effects where supported.

## 30.2 Example: Create Student

A single Express handler validates a name, looks up an email, creates a record and returns a response. The canonical use case records the input, validation condition, duplicate-email branch, persistence operation and response outcomes.

Example outcomes: missing name -> 400; existing email -> 409; successful creation -> 201. These values are illustrative. The analyzer must derive actual status codes, response shapes and ordering from the source.

## 30.3 Evidence and uncertainty

Each finding shall include an identifier, source file and symbol or line range, detection method, supporting evidence, status and confidence where useful. Confirmed means directly supported by evidence. Inferred means derived from evidence and subject to review. Unresolved means evidence is insufficient.

Track relationships between findings and affected features. A critical unresolved behavior blocks approval of the affected feature until the developer resolves it or explicitly records an accepted limitation. Never silently promote an inference to a confirmed fact.
