import express from "express";
import { students } from "./data/students.ts";
import { findByName, findStudent } from "./students/student.service.ts";

const app = express();
app.use(express.json());

app.get("/students", (req, res) => {
  const { name } = req.query;
  if (typeof name === "string") {
    res.json(findByName(name));
    return;
  }
  res.json(students);
});

app.get("/students/:id", (req, res) => {
  const id = Number(req.params.id);
  if (Number.isNaN(id)) {
    return res.status(400).json({ message: "The ID must be a number." });
  }
  const student = findStudent(id);
  if (!student) {
    return res.status(404).json({ message: `Student ${id} not found.` });
  }
  res.json(student);
});

app.get("/statistics", (_req, res) => {
  const active = students.filter((student) => student.active);
  res.json({ total: students.length, active: active.length });
});

// The next free ID.
let nextId = students.length + 1;

app.post("/students", (req, res) => {
  const { name, age, email } = req.body;
  if (typeof name !== "string" || typeof age !== "number") {
    return res.status(400).json({ message: "A name and an age are required." });
  }
  const student = { id: nextId++, name, age, active: true, email };
  students.push(student);
  res.status(201).json(student);
});

app.put("/students/:id", (req, res) => {
  const student = findStudent(Number(req.params.id));
  if (!student) {
    return res.status(404).json({ message: "Student not found." });
  }
  const { name, age } = req.body;
  if (typeof name !== "string" || typeof age !== "number") {
    return res.status(400).json({ message: "A name and an age are required." });
  }
  student.name = name;
  student.age = age;
  res.json(student);
});

app.delete("/students/:id", (req, res) => {
  const index = students.findIndex((student) => student.id === Number(req.params.id));
  if (index === -1) {
    return res.status(404).json({ message: "Student not found." });
  }
  students.splice(index, 1);
  res.status(204).send();
});

// Not converted yet: the body decides which fields change, so this route must be reported.
app.patch("/students/:id", (req, res) => {
  const student = findStudent(Number(req.params.id));
  if (!student) {
    return res.status(404).json({ message: "Student not found." });
  }
  Object.assign(student, req.body);
  res.json(student);
});

app.listen(Number(process.env.PORT ?? 3000));
