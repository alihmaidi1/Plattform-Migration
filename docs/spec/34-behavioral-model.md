# 34. Behavioral Model

## 34.1 Position in the architecture

The Behavioral Model is a framework-independent part of the Canonical Model. It represents the observable behavior of a use case, including decisions, ordering and side effects. Keep source syntax and framework details in the Source Model and evidence references.

## 34.2 Minimum representation

Represent a use case with an identifier, inputs, outputs, steps and transitions. Supported steps include validation, conditional decisions, calculations, calls, persistence operations, error outcomes and responses. Record relevant data dependencies and ordering between steps.

Each step or finding should reference its source file and symbol or line range, detection method and evidence status. Associate unresolved issues with affected steps and features. Version the model and validate its serialized schema.

## 34.3 Example: Create Student

Input: name and email. Step 1: validate required name. Step 2: look up the email. If it exists, return a conflict outcome. Otherwise, create the student and return the created response. Actual status codes and response shapes must come from source evidence.

Represent the duplicate branch and early return explicitly. Keep the persistence operation after the validation and duplicate check when that order is supported by the source. Capture relevant failure paths when known.

## 34.4 Rule and workflow distinction

A business rule describes a decision or calculation. A workflow describes how decisions and operations are sequenced. The model shall retain both where needed for behavior preservation.
