import fs from "node:fs";
import path from "node:path";

import Database from "better-sqlite3";

import type { Task, TaskInput } from "./types.js";

function ensureDirectoryExists(filePath: string) {
  const directory = path.dirname(filePath);
  fs.mkdirSync(directory, { recursive: true });
}

function mapTask(row: Record<string, unknown>): Task {
  return {
    id: String(row.id),
    title: String(row.title),
    description: String(row.description ?? ""),
    status: row.status as Task["status"],
    category: (row.category as Task["category"]) ?? "study",
    rank: (row.rank as Task["rank"]) ?? "D",
    xp: Number(row.xp ?? 40),
    isDaily: Boolean(row.is_daily),
    targetDate: row.target_date ? String(row.target_date) : null,
    startedAt: row.started_at ? String(row.started_at) : null,
    completedAt: row.completed_at ? String(row.completed_at) : null,
    createdAt: String(row.created_at),
    updatedAt: String(row.updated_at),
  };
}

function isAllowedTransition(from: Task["status"], to: Task["status"]) {
  return from === to || (from === "todo" && to === "doing") || (from === "doing" && to === "done");
}

export class TaskRepository {
  private readonly db: Database.Database;

  constructor(filename = path.resolve(process.cwd(), "data", "tasks.db")) {
    ensureDirectoryExists(filename);
    this.db = new Database(filename);
    this.db.pragma("journal_mode = WAL");
    this.createSchema();
  }

  private createSchema() {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS tasks (
        id TEXT PRIMARY KEY,
        title TEXT NOT NULL,
        description TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL CHECK(status IN ('todo', 'doing', 'done')),
        category TEXT NOT NULL DEFAULT 'study' CHECK(category IN ('study', 'gym', 'discipline', 'mindset')),
        rank TEXT NOT NULL DEFAULT 'D' CHECK(rank IN ('E', 'D', 'C', 'B', 'A', 'S')),
        xp INTEGER NOT NULL DEFAULT 40,
        is_daily INTEGER NOT NULL DEFAULT 1,
        target_date TEXT,
        started_at TEXT,
        completed_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const columns = this.db.prepare("PRAGMA table_info(tasks)").all() as Array<{ name: string }>;
    const columnNames = new Set(columns.map((column) => column.name));

    if (!columnNames.has("started_at")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN started_at TEXT;");
    }

    if (!columnNames.has("completed_at")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN completed_at TEXT;");
    }

    if (!columnNames.has("category")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN category TEXT NOT NULL DEFAULT 'study';");
    }

    if (!columnNames.has("rank")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN rank TEXT NOT NULL DEFAULT 'D';");
    }

    if (!columnNames.has("xp")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN xp INTEGER NOT NULL DEFAULT 40;");
    }

    if (!columnNames.has("is_daily")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN is_daily INTEGER NOT NULL DEFAULT 1;");
    }

    if (!columnNames.has("target_date")) {
      this.db.exec("ALTER TABLE tasks ADD COLUMN target_date TEXT;");
    }
  }

  list(): Task[] {
    const rows = this.db
      .prepare(
        `
          SELECT *
          FROM tasks
          ORDER BY
            CASE status
              WHEN 'doing' THEN 1
              WHEN 'todo' THEN 2
              ELSE 3
            END,
            COALESCE(target_date, '9999-12-31') ASC,
            updated_at DESC
        `,
      )
      .all() as Record<string, unknown>[];

    return rows.map(mapTask);
  }

  create(input: Required<TaskInput>): Task {
    const now = new Date().toISOString();
    const id =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const status: Task["status"] = "todo";

    this.db
      .prepare(
        `
          INSERT INTO tasks (
            id,
            title,
            description,
            status,
            category,
            rank,
            xp,
            is_daily,
            target_date,
            started_at,
            completed_at,
            created_at,
            updated_at
          )
          VALUES (
            @id,
            @title,
            @description,
            @status,
            @category,
            @rank,
            @xp,
            @isDaily,
            @targetDate,
            @startedAt,
            @completedAt,
            @createdAt,
            @updatedAt
          )
        `,
      )
      .run({
        id,
        title: input.title,
        description: input.description,
        status,
        category: input.category,
        rank: input.rank,
        xp: input.xp,
        isDaily: input.isDaily ? 1 : 0,
        targetDate: input.targetDate,
        startedAt: null,
        completedAt: null,
        createdAt: now,
        updatedAt: now,
      });

    return this.getById(id);
  }

  update(id: string, input: Required<TaskInput>): Task | null {
    const existing = this.getOptional(id);
    if (!existing) {
      return null;
    }

    if (!isAllowedTransition(existing.status, input.status)) {
      throw new Error(`INVALID_STATUS_TRANSITION:${existing.status}:${input.status}`);
    }

    const now = new Date().toISOString();
    const startedAt = existing.startedAt ?? (input.status === "doing" || input.status === "done" ? now : null);
    const completedAt = input.status === "done" ? existing.completedAt ?? now : existing.completedAt;

    this.db
      .prepare(
        `
          UPDATE tasks
          SET title = @title,
              description = @description,
              status = @status,
              category = @category,
              rank = @rank,
              xp = @xp,
              is_daily = @isDaily,
              target_date = @targetDate,
              started_at = @startedAt,
              completed_at = @completedAt,
              updated_at = @updatedAt
          WHERE id = @id
        `,
      )
      .run({
        id,
        title: input.title,
        description: input.description,
        status: input.status,
        category: input.category,
        rank: input.rank,
        xp: input.xp,
        isDaily: input.isDaily ? 1 : 0,
        targetDate: input.targetDate,
        startedAt,
        completedAt,
        updatedAt: now,
      });

    return this.getById(id);
  }

  delete(id: string): boolean {
    const result = this.db.prepare("DELETE FROM tasks WHERE id = ?").run(id);
    return result.changes > 0;
  }

  close() {
    this.db.close();
  }

  private getOptional(id: string): Task | null {
    const row = this.db.prepare("SELECT * FROM tasks WHERE id = ?").get(id) as Record<string, unknown> | undefined;
    return row ? mapTask(row) : null;
  }

  private getById(id: string): Task {
    const task = this.getOptional(id);
    if (!task) {
      throw new Error(`Task ${id} not found`);
    }

    return task;
  }
}
