export type Priority = "low" | "medium" | "high";

export type CategoryColor = "sage" | "sand" | "clay" | "sky" | "plum" | "slate";

export type ReminderOffset = 0 | 5 | 15 | 30 | 60 | 1440;

export interface Category {
  id: string;
  user_id: string;
  name: string;
  color: CategoryColor;
  position: number;
  created_at: string;
}

export interface Task {
  id: string;
  user_id: string;
  title: string;
  notes: string | null;
  category_id: string | null;
  priority: Priority;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  reminders: ReminderOffset[];
  completed_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Profile {
  id: string;
  display_name: string | null;
  timezone: string;
  default_reminders: ReminderOffset[];
}

export interface TaskInput {
  title: string;
  notes: string | null;
  category_id: string | null;
  priority: Priority;
  start_at: string;
  end_at: string | null;
  all_day: boolean;
  reminders: ReminderOffset[];
}

export interface DayCount {
  day: string; // YYYY-MM-DD
  total: number;
  done: number;
}

export interface Goal {
  id: string;
  user_id: string;
  year: number;
  title: string;
  notes: string | null;
  category_id: string | null;
  /** null = goal sekali capai (ditandai manual) */
  target: number | null;
  progress: number;
  unit: string | null;
  completed_at: string | null;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface GoalInput {
  year: number;
  title: string;
  notes: string | null;
  category_id: string | null;
  target: number | null;
  progress: number;
  unit: string | null;
}
