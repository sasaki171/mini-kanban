import { startTransition, useDeferredValue, useEffect, useEffectEvent, useMemo, useState, type FormEvent } from "react";
import "./App.css";

type TaskStatus = "todo" | "doing" | "done";
type ThemeMode = "light" | "dark";

interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface TaskFormState {
  title: string;
  description: string;
}

interface TaskEditState extends TaskFormState {
  status: TaskStatus;
}

const API_URL = import.meta.env.VITE_API_URL ?? "/api";

const columnMeta: Record<TaskStatus, { title: string; accent: string; description: string }> = {
  todo: {
    title: "A fazer",
    accent: "var(--todo-accent)",
    description: "Ideias, backlog e proximos passos.",
  },
  doing: {
    title: "Em andamento",
    accent: "var(--doing-accent)",
    description: "O que esta recebendo foco agora.",
  },
  done: {
    title: "Concluido",
    accent: "var(--done-accent)",
    description: "Entregas finalizadas e prontas.",
  },
};

const emptyForm: TaskFormState = {
  title: "",
  description: "",
};

function formatDate(date: string) {
  return new Date(date).toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function formatElapsedTime(task: Task) {
  if (!task.startedAt) {
    return "Ainda nao iniciada";
  }

  const start = new Date(task.startedAt).getTime();
  const end = task.completedAt ? new Date(task.completedAt).getTime() : Date.now();
  const diffInMinutes = Math.max(1, Math.floor((end - start) / 60000));
  const hours = Math.floor(diffInMinutes / 60);
  const minutes = diffInMinutes % 60;

  if (hours === 0) {
    return `${diffInMinutes} min`;
  }

  if (minutes === 0) {
    return `${hours} h`;
  }

  return `${hours} h ${minutes} min`;
}

function getNextStatus(task: Task): TaskStatus | null {
  if (task.status === "todo") {
    return "doing";
  }

  if (task.status === "doing") {
    return "done";
  }

  return null;
}

function App() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [createForm, setCreateForm] = useState<TaskFormState>(emptyForm);
  const [editingTask, setEditingTask] = useState<Task | null>(null);
  const [draft, setDraft] = useState<TaskEditState>({ ...emptyForm, status: "todo" });
  const [search, setSearch] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    const savedTheme = window.localStorage.getItem("mini-kanban-theme");
    return savedTheme === "dark" ? "dark" : "light";
  });

  const deferredSearch = useDeferredValue(search);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    window.localStorage.setItem("mini-kanban-theme", theme);
  }, [theme]);

  const loadTasks = useEffectEvent(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`${API_URL}/tasks`);
      if (!response.ok) {
        throw new Error("Nao foi possivel carregar as tarefas.");
      }

      const data: Task[] = await response.json();
      startTransition(() => {
        setTasks(data);
      });
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : "Erro inesperado ao buscar tarefas.");
    } finally {
      setLoading(false);
    }
  });

  useEffect(() => {
    void loadTasks();
  }, []);

  const filteredTasks = useMemo(() => {
    const query = deferredSearch.trim().toLowerCase();
    if (!query) {
      return tasks;
    }

    return tasks.filter((task) =>
      [task.title, task.description, columnMeta[task.status].title].some((value) =>
        value.toLowerCase().includes(query),
      ),
    );
  }, [deferredSearch, tasks]);

  const columnData = useMemo(
    () =>
      (Object.keys(columnMeta) as TaskStatus[]).map((status) => ({
        status,
        ...columnMeta[status],
        tasks: filteredTasks.filter((task) => task.status === status),
      })),
    [filteredTasks],
  );

  const completionRate = tasks.length === 0 ? 0 : Math.round((tasks.filter((task) => task.status === "done").length / tasks.length) * 100);
  const activeTasks = tasks.filter((task) => task.status !== "done").length;
  const tasksInProgress = tasks.filter((task) => task.status === "doing").length;
  const latestUpdate = tasks.length > 0 ? [...tasks].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0] : null;

  async function request<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(`${API_URL}${url}`, {
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers ?? {}),
      },
      ...options,
    });

    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as { message?: string; issues?: string[] } | null;
      const details = payload?.issues?.join(" ") ?? payload?.message ?? "Falha na requisicao.";
      throw new Error(details);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json() as Promise<T>;
  }

  async function handleCreateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    try {
      setSaving(true);
      setError(null);
      await request<Task>("/tasks", {
        method: "POST",
        body: JSON.stringify(createForm),
      });
      setCreateForm(emptyForm);
      await loadTasks();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : "Nao foi possivel criar a tarefa.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteTask(id: string) {
    try {
      setSaving(true);
      setError(null);
      await request<void>(`/tasks/${id}`, { method: "DELETE" });
      await loadTasks();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : "Nao foi possivel excluir a tarefa.");
    } finally {
      setSaving(false);
    }
  }

  function startEditing(task: Task) {
    setEditingTask(task);
    setDraft({
      title: task.title,
      description: task.description,
      status: task.status,
    });
  }

  async function handleUpdateTask(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingTask) {
      return;
    }

    try {
      setSaving(true);
      setError(null);
      await request<Task>(`/tasks/${editingTask.id}`, {
        method: "PUT",
        body: JSON.stringify(draft),
      });
      setEditingTask(null);
      setDraft({ ...emptyForm, status: "todo" });
      await loadTasks();
    } catch (updateError) {
      setError(updateError instanceof Error ? updateError.message : "Nao foi possivel atualizar a tarefa.");
    } finally {
      setSaving(false);
    }
  }

  async function moveTask(task: Task, status: TaskStatus) {
    try {
      setSaving(true);
      setError(null);
      await request<Task>(`/tasks/${task.id}`, {
        method: "PUT",
        body: JSON.stringify({
          title: task.title,
          description: task.description,
          status,
        }),
      });
      await loadTasks();
    } catch (moveError) {
      setError(moveError instanceof Error ? moveError.message : "Nao foi possivel mover a tarefa.");
    } finally {
      setSaving(false);
    }
  }

  async function advanceTask(task: Task) {
    const nextStatus = getNextStatus(task);
    if (!nextStatus) {
      return;
    }

    await moveTask(task, nextStatus);
  }

  return (
    <div className="page-shell">
      <div className="ambient ambient-left" />
      <div className="ambient ambient-right" />

      <main className="app-layout">
        <section className="topbar">
          <div className="brand-block">
            <span className="brand-mark" />
            <div>
              <strong>Kanban Desk</strong>
              <p>Painel de tarefas com persistencia local</p>
            </div>
          </div>

          <button
            type="button"
            className="theme-toggle"
            onClick={() => setTheme((current) => (current === "light" ? "dark" : "light"))}
          >
            <span>{theme === "light" ? "Tema escuro" : "Tema claro"}</span>
            <strong>{theme === "light" ? "Dark" : "Light"}</strong>
          </button>
        </section>

        <section className="hero-card">
          <div className="hero-copy-block">
            <div className="hero-chip-row">
              <span className="hero-chip">React + TypeScript</span>
              <span className="hero-chip">Express API</span>
              <span className="hero-chip">SQLite</span>
            </div>

            <div>
              <p className="eyebrow">Sistema de Gestao de Tarefas</p>
              <h1>Mini Kanban fullstack com leitura mais limpa e um fluxo natural para o dia a dia.</h1>
              <p className="hero-copy">
                Crie tarefas em A fazer, mova para Em andamento quando iniciar o trabalho e conclua apenas depois da etapa ativa.
              </p>
            </div>

            <div className="hero-insights">
              <article>
                <span>Ativas</span>
                <strong>{activeTasks}</strong>
              </article>
              <article>
                <span>Em andamento</span>
                <strong>{tasksInProgress}</strong>
              </article>
              <article>
                <span>Conclusao</span>
                <strong>{completionRate}%</strong>
              </article>
              <article>
                <span>Ultima mudanca</span>
                <strong>{latestUpdate ? formatDate(latestUpdate.updatedAt) : "Sem dados"}</strong>
              </article>
            </div>
          </div>

          <aside className="overview-card">
            <div className="overview-top">
              <p className="eyebrow">Visao geral</p>
              <strong>Quadro operacional</strong>
            </div>

            <div className="progress-panel">
              <div className="progress-labels">
                <span>Entrega concluida</span>
                <strong>{completionRate}%</strong>
              </div>
              <div className="progress-bar">
                <span style={{ width: `${completionRate}%` }} />
              </div>
            </div>

            <div className="stats-grid">
              {columnData.map((column) => (
                <article key={column.status} className="stat-card">
                  <span className="stat-dot" style={{ background: column.accent }} />
                  <strong>{column.tasks.length}</strong>
                  <span>{column.title}</span>
                </article>
              ))}
            </div>
          </aside>
        </section>

        <section className="toolbar">
          <label className="search-field">
            <span>Buscar tarefa</span>
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Ex.: onboarding, API, review..."
            />
          </label>

          <div className="toolbar-copy">
            <strong>{tasks.length}</strong>
            <span>{filteredTasks.length === tasks.length ? "tarefas persistidas no banco SQLite" : `${filteredTasks.length} tarefas visiveis na busca`}</span>
          </div>
        </section>

        <section className="content-grid">
          <aside className="composer-card">
            <div className="section-heading">
              <p className="eyebrow">Nova tarefa</p>
              <h2>Adicionar item ao quadro</h2>
            </div>

            <form className="task-form" onSubmit={handleCreateTask}>
              <label>
                Titulo
                <input
                  value={createForm.title}
                  onChange={(event) => setCreateForm((current) => ({ ...current, title: event.target.value }))}
                  placeholder="Preparar apresentacao"
                  maxLength={120}
                  required
                />
              </label>

              <label>
                Descricao
                <textarea
                  value={createForm.description}
                  onChange={(event) =>
                    setCreateForm((current) => ({ ...current, description: event.target.value }))
                  }
                  placeholder="Contexto, proximo passo, criterio de pronto..."
                  maxLength={400}
                  rows={5}
                />
              </label>

              <label>
                Fluxo inicial
                <input value="A fazer" disabled />
              </label>

              <button type="submit" disabled={saving}>
                {saving ? "Salvando..." : "Criar tarefa"}
              </button>
            </form>

            {error ? <p className="feedback error">{error}</p> : null}
            {loading ? <p className="feedback">Carregando tarefas...</p> : null}
          </aside>

          <section className="board-grid">
            {columnData.map((column) => (
              <article key={column.status} className="board-column">
                <header className="column-header">
                  <div className="column-title-row">
                    <div>
                      <span className="column-pill" style={{ background: column.accent }} />
                      <h3>{column.title}</h3>
                    </div>
                    <strong className="column-count">{column.tasks.length}</strong>
                  </div>
                  <p>{column.description}</p>
                </header>

                <div className="column-stack">
                  {column.tasks.length === 0 ? (
                    <div className="empty-state">
                      <p>Nenhuma tarefa por aqui ainda.</p>
                    </div>
                  ) : (
                    column.tasks.map((task) => (
                      <article key={task.id} className="task-card">
                        <div className="task-card-top">
                          <div>
                            <span className="task-tag" style={{ color: column.accent }}>
                              {column.title}
                            </span>
                            <h4>{task.title}</h4>
                            <p>{task.description || "Sem descricao adicional."}</p>
                          </div>
                          <span>{formatDate(task.updatedAt)}</span>
                        </div>

                        <div className="task-meta-row">
                          <span className="task-meta-label">Tempo no fluxo</span>
                          <strong>{formatElapsedTime(task)}</strong>
                        </div>

                        <label className="status-picker">
                          Proxima etapa
                          <select
                            value={task.status}
                            onChange={(event) => moveTask(task, event.target.value as TaskStatus)}
                            disabled={saving}
                          >
                            <option value={task.status}>{columnMeta[task.status].title}</option>
                            {getNextStatus(task) ? <option value={getNextStatus(task)!}>{columnMeta[getNextStatus(task)!].title}</option> : null}
                          </select>
                        </label>

                        <div className="task-actions">
                          {getNextStatus(task) ? (
                            <button type="button" onClick={() => advanceTask(task)}>
                              {task.status === "todo" ? "Iniciar tarefa" : "Finalizar tarefa"}
                            </button>
                          ) : null}
                          <button type="button" className="secondary-button" onClick={() => startEditing(task)}>
                            Editar
                          </button>
                          <button type="button" className="ghost-button" onClick={() => handleDeleteTask(task.id)}>
                            Excluir
                          </button>
                        </div>
                      </article>
                    ))
                  )}
                </div>
              </article>
            ))}
          </section>
        </section>

        {editingTask ? (
          <div className="modal-backdrop" role="presentation" onClick={() => setEditingTask(null)}>
            <section className="modal-card" role="dialog" aria-modal="true" onClick={(event) => event.stopPropagation()}>
              <div className="section-heading">
                <p className="eyebrow">Editar tarefa</p>
                <h2>Ajustar detalhes do card</h2>
              </div>

              <form className="task-form" onSubmit={handleUpdateTask}>
                <label>
                  Titulo
                  <input
                    value={draft.title}
                    onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))}
                    maxLength={120}
                    required
                  />
                </label>

                <label>
                  Descricao
                  <textarea
                    value={draft.description}
                    onChange={(event) => setDraft((current) => ({ ...current, description: event.target.value }))}
                    rows={5}
                    maxLength={400}
                  />
                </label>

                <label>
                  Status
                  <select
                    value={draft.status}
                    onChange={(event) => setDraft((current) => ({ ...current, status: event.target.value as TaskStatus }))}
                  >
                    <option value={editingTask.status}>{columnMeta[editingTask.status].title}</option>
                    {getNextStatus(editingTask) ? (
                      <option value={getNextStatus(editingTask)!}>{columnMeta[getNextStatus(editingTask)!].title}</option>
                    ) : null}
                  </select>
                </label>

                <div className="modal-actions">
                  <button type="button" className="secondary-button" onClick={() => setEditingTask(null)}>
                    Cancelar
                  </button>
                  <button type="submit" disabled={saving}>
                    {saving ? "Salvando..." : "Salvar alteracoes"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        ) : null}
      </main>
    </div>
  );
}

export default App;
