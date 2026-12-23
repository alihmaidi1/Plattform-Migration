# 31. Verification and Human Review

## 31.1 Characterization tests

When the source can be run in an authorized, isolated test environment, use existing tests or propose characterization cases from observed behavior. Include success, validation failure, duplicate data and relevant error paths. Use test data and isolated dependencies.

Capture observable results such as status codes, response bodies, database effects and external calls where practical. Do not execute against production data. If execution is unavailable, report the limitation and continue supported static analysis.

## 31.2 Differential validation

Run equivalent cases against the source and generated target when feasible. Compare contract details and relevant effects. Normalize documented nondeterministic values such as timestamps and generated IDs without hiding meaningful differences.

Record Passed, Failed, Partially Passed, Not Testable or Requires Human Review per case. Report coverage and unresolved differences. Passing sampled cases provides evidence for those cases and does not establish full equivalence.

## 31.3 AI assistance

Apply deterministic extraction and mapping first. For unresolved semantic questions, AI may propose an interpretation with source references and uncertainty. Validate the proposal against evidence, tests and applicable rules. Require developer review for material ambiguity.

## 31.4 Approval

Present the extracted behavior, evidence, generated changes, validation results and outstanding issues for each feature. Record the developer decision and create a checkpoint after approval. Continue to the next feature according to the existing approval workflow.
