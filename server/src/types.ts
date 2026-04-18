export const TASK_STATUSES = ["todo", "doing", "done"] as const;
export const TASK_CATEGORIES = ["study", "gym", "discipline", "mindset"] as const;
export const TASK_RANKS = ["E", "D", "C", "B", "A", "S"] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];
export type TaskCategory = (typeof TASK_CATEGORIES)[number];
export type TaskRank = (typeof TASK_RANKS)[number];

export interface Task {
  id: string;
  title: string;
  description: string;
  status: TaskStatus;
  category: TaskCategory;
  rank: TaskRank;
  xp: number;
  isDaily: boolean;
  targetDate: string | null;
  startedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TaskInput {
  title: string;
  description?: string;
  status?: TaskStatus;
  category?: TaskCategory;
  rank?: TaskRank;
  xp?: number;
  isDaily?: boolean;
  targetDate?: string | null;
}
