import { readFileSync } from "node:fs";

// The relative path is the same from src/generation/templates/ and from dist/generation/templates/.
const FOLDER = new URL("../../../templates/aspnet/", import.meta.url);

type TemplateName =
  | "Action.cs"
  | "Answers.cs"
  | "Controller.cs"
  | "Counter.cs"
  | "Data.cs"
  | "Dto.cs"
  | "Function.cs"
  | "Functions.cs"
  | "JsonNumbers.cs"
  | "JsonValues.cs"
  | "KeepBlankText.cs"
  | "List.cs"
  | "ListValues.cs"
  | "Model.cs"
  | "Middleware.cs"
  | "NumberValues.cs"
  | "OneAtATime.cs"
  | "OptionalValues.cs"
  | "Program.cs"
  | "Project.csproj"
  | "QueryValues.cs"
  | "RequestBody.cs";

export function readTemplate(name: TemplateName): string {
  return readFileSync(new URL(name, FOLDER), "utf8");
}
