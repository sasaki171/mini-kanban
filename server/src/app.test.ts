import fs from "node:fs";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import test, { afterEach, describe } from "node:test";

import request from "supertest";

import { createApp } from "./app.js";
import { TaskRepository } from "./database.js";

const repositories: TaskRepository[] = [];
const tempDirectories: string[] = [];

afterEach(() => {
  repositories.splice(0).forEach((repository) => repository.close());
  tempDirectories.splice(0).forEach((directory) => fs.rmSync(directory, { recursive: true, force: true }));
});

function createTestServer() {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "mini-kanban-"));
  const repository = new TaskRepository(path.join(directory, "tasks.db"));
  const { app } = createApp({ repository });
  repositories.push(repository);
  tempDirectories.push(directory);
  return app;
}

describe("tasks API", () => {
  test("creates and lists tasks sempre iniciando em todo com metadados do sistema", async () => {
    const app = createTestServer();

    const createResponse = await request(app).post("/tasks").send({
      title: "Preparar entrevista",
      description: "Montar demo funcional",
      status: "done",
      category: "gym",
      rank: "B",
      xp: 110,
      isDaily: false,
      targetDate: "2026-04-20",
    });

    assert.equal(createResponse.status, 201);
    assert.equal(createResponse.body.title, "Preparar entrevista");
    assert.equal(createResponse.body.status, "todo");
    assert.equal(createResponse.body.category, "gym");
    assert.equal(createResponse.body.rank, "B");
    assert.equal(createResponse.body.xp, 110);
    assert.equal(createResponse.body.isDaily, false);
    assert.equal(createResponse.body.targetDate, "2026-04-20");

    const listResponse = await request(app).get("/tasks");
    assert.equal(listResponse.status, 200);
    assert.equal(listResponse.body.length, 1);
  });

  test("updates a task status", async () => {
    const app = createTestServer();
    const created = await request(app).post("/tasks").send({ title: "Mover card", status: "todo" });

    const updated = await request(app).put(`/tasks/${created.body.id}`).send({
      title: "Mover card",
      description: "",
      status: "doing",
      category: "study",
      rank: "C",
      xp: 70,
      isDaily: true,
      targetDate: "2026-04-18",
    });

    assert.equal(updated.status, 200);
    assert.equal(updated.body.status, "doing");
    assert.equal(updated.body.rank, "C");
    assert.equal(updated.body.xp, 70);
    assert.ok(updated.body.startedAt);
  });

  test("impede concluir sem passar por em andamento", async () => {
    const app = createTestServer();
    const created = await request(app).post("/tasks").send({ title: "Pular etapa" });

    const response = await request(app).put(`/tasks/${created.body.id}`).send({
      title: "Pular etapa",
      description: "",
      status: "done",
      category: "discipline",
      rank: "A",
      xp: 160,
      isDaily: true,
      targetDate: "2026-04-19",
    });

    assert.equal(response.status, 400);
  });

  test("validates required fields", async () => {
    const app = createTestServer();
    const response = await request(app).post("/tasks").send({ title: "" });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Dados invalidos.");
  });

  test("validates xp boundaries", async () => {
    const app = createTestServer();
    const response = await request(app).post("/tasks").send({
      title: "Treino impossivel",
      xp: 5,
    });

    assert.equal(response.status, 400);
    assert.equal(response.body.message, "Dados invalidos.");
  });
});
