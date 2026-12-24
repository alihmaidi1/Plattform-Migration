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

// Not converted yet: these routes change the list, so each of them must be reported.
app.post("/students", (req, res) => {
  const student = { id: students.length + 1, ...req.body };
  students.push(student);
  res.status(201).json(student);
});

app.delete("/students/:id", (req, res) => {
  const index = students.findIndex((student) => student.id === Number(req.params.id));
  if (index === -1) {
    return res.status(404).json({ message: "Student not found." });
  }
  students.splice(index, 1);
  res.status(204).send();
});

app.listen(Number(process.env.PORT ?? 3000));
