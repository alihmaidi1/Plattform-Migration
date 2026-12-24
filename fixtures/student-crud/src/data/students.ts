import type { Student } from "../students/student.ts";

// The data lives in memory, so it starts again with these students.
export const students: Student[] = [
  { id: 1, name: "Sara", age: 20, active: true, email: "sara@example.com" },
  { id: 2, name: "Omar", age: 17, active: true },
  { id: 3, name: "Lina", age: 25, active: false, email: "lina@example.com" },
];
