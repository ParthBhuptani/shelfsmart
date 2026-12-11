import express from "express";
import path from "node:path";
import fs from "node:fs";
import { openDb } from "./db";
import { createApp } from "./app";

const app = createApp(openDb(process.env.DB_FILE ?? "shelfsmart.db"));
const dist = path.resolve("dist");
if (fs.existsSync(dist)) {
  app.use(express.static(dist));
  app.get("*", (_req, res) => res.sendFile(path.join(dist, "index.html")));
}
const port = Number(process.env.PORT ?? 3001);
app.listen(port, () => console.log(`ShelfSmart running on http://localhost:${port}`));
