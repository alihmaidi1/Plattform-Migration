import express from "express";

const app = express();

// Supported: direct GET routes with a static JSON response.
app.get("/hello", (_req, res) => {
  res.json({ Message: "Hello, world!", version: 1, tags: ["demo", "static"], next: null });
});

app.get("/maintenance", (_req, res) => {
  res.status(503).json({ available: false, retryAfterSeconds: 30 });
});

// Unsupported in V0.1: each of these must be reported, never dropped.
app.get("/time", (_req, res) => {
  res.json({ now: Date.now() });
});

app.get("/hello/:name", (req, res) => {
  res.json({ message: `Hello, ${req.params.name}!` });
});

app.post("/hello", (_req, res) => {
  res.status(201).json({ created: true });
});

app.listen(Number(process.env.PORT ?? 3000));
