import type { Input } from "../../models/index.js";

/** Gives the C# variable that holds a value of the request. */
export type WriteInput = (input: Input) => string;
