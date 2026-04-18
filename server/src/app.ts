import express from "express";
import cors from "cors";
import { ZodError } from "zod";

import { TaskRepository } from "./database.js";
import { taskSchema } from "./schemas.js";

interface AppOptions {
  repository?: TaskRepository;
}

export function createApp(options: AppOptions = {}) {
  const repository = options.repository ?? new TaskRepository();
  const app = express();

  app.use(cors());
  app.use(express.json());

  app.get("/health", (_request, response) => {
    response.json({ status: "ok" });
  });

  app.get("/tasks", (_request, response) => {
    response.json(repository.list());
  });

  app.post("/tasks", (request, response, next) => {
    try {
      const payload = taskSchema.parse(request.body);
      const task = repository.create(payload);
      response.status(201).json(task);
    } catch (error) {
      next(error);
    }
  });

  app.put("/tasks/:id", (request, response, next) => {
    try {
      const payload = taskSchema.parse(request.body);
      const task = repository.update(request.params.id, payload);

      if (!task) {
        response.status(404).json({ message: "Tarefa nao encontrada." });
        return;
      }

      response.json(task);
    } catch (error) {
      next(error);
    }
  });

  app.delete("/tasks/:id", (request, response) => {
    const deleted = repository.delete(request.params.id);
    if (!deleted) {
      response.status(404).json({ message: "Tarefa nao encontrada." });
      return;
    }

    response.status(204).send();
  });

  app.use((error: unknown, _request: express.Request, response: express.Response, _next: express.NextFunction) => {
    if (error instanceof ZodError) {
      response.status(400).json({
        message: "Dados invalidos.",
        issues: error.issues.map((issue: { message: string }) => issue.message),
      });
      return;
    }

    if (error instanceof Error && error.message.startsWith("INVALID_STATUS_TRANSITION:")) {
      response.status(400).json({
        message: "Fluxo invalido. A missao precisa sair de Em espera para Em progresso e depois para Concluida.",
      });
      return;
    }

    response.status(500).json({ message: "Erro interno do servidor." });
  });

  return { app, repository };
}
