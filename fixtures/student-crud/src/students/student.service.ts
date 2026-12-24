import { students } from "../data/students.ts";
import type { Student } from "./student.ts";

export function findStudent(id: number): Student | undefined {
  return students.find((student) => student.id === id);
}

export function findByName(name: string): Student[] {
  return students.filter((student) => student.name === name);
}
