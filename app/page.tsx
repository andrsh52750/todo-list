"use client";

import { useSyncExternalStore, useState } from "react";
import { ListChecks, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Task = {
  id: string;
  text: string;
  done: boolean;
};

const STORAGE_KEY = "task-list.tasks";
const EMPTY_TASKS: Task[] = [];

let cachedRaw: string | null = null;
let cachedTasks: Task[] = EMPTY_TASKS;
let listeners = new Set<() => void>();

function getTasksSnapshot(): Task[] {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  if (raw !== cachedRaw) {
    cachedRaw = raw;
    cachedTasks = parseStoredTasks(raw);
  }
  return cachedTasks;
}

function getServerTasksSnapshot(): Task[] {
  return EMPTY_TASKS;
}

function subscribeTasks(listener: () => void): () => void {
  listeners.add(listener);

  const handleStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function emitTasksChange(): void {
  listeners.forEach((listener) => listener());
}

function saveTasks(nextTasks: Task[]): void {
  const raw = JSON.stringify(nextTasks);
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Хранилище может быть недоступно (например, переполнено или запрещено).
  }
  cachedRaw = raw;
  cachedTasks = nextTasks;
  emitTasksChange();
}

function createTaskId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function parseStoredTasks(raw: string | null): Task[] {
  if (!raw) {
    return [];
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [];
    }

    return parsed.filter(
      (item): item is Task =>
        typeof item === "object" &&
        item !== null &&
        typeof (item as Task).id === "string" &&
        typeof (item as Task).text === "string" &&
        typeof (item as Task).done === "boolean"
    );
  } catch {
    return [];
  }
}

export default function HomePage() {
  const tasks = useSyncExternalStore(
    subscribeTasks,
    getTasksSnapshot,
    getServerTasksSnapshot
  );
  const [value, setValue] = useState("");

  const addTask = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = value.trim();
    if (!text) {
      return;
    }

    const id = createTaskId();
    saveTasks([...tasks, { id, text, done: false }]);
    setValue("");
  };

  const toggleTask = (id: string) => {
    saveTasks(
      tasks.map((task) =>
        task.id === id ? { ...task, done: !task.done } : task
      )
    );
  };

  const removeTask = (id: string) => {
    saveTasks(tasks.filter((task) => task.id !== id));
  };

  return (
    <div className="flex justify-center px-4 py-12 sm:py-16">
      <div className="w-full max-w-xl space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <header className="space-y-2 text-center">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            Список задач
          </h1>
          <p className="text-sm text-muted-foreground sm:text-base">
            Короткий и понятный список ваших дел на каждый день.
          </p>
        </header>

        <Card>
          <CardContent>
            <form
              className="flex flex-col gap-3 sm:flex-row"
              onSubmit={addTask}
            >
              <Input
                type="text"
                placeholder="Что нужно сделать?"
                aria-label="Название задачи"
                className="h-11 flex-1"
                value={value}
                onChange={(event) => setValue(event.target.value)}
              />
              <Button type="submit" className="h-11 gap-2 sm:w-auto">
                <Plus className="h-4 w-4" aria-hidden="true" />
                Добавить
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <CardTitle className="text-base">Мои задачи</CardTitle>
            <span className="text-xs font-medium text-muted-foreground">
              {tasks.length === 0 ? "Пока пусто" : `Всего: ${tasks.length}`}
            </span>
          </CardHeader>
          <CardContent>
            {tasks.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed border-border/80 px-6 py-10 text-center">
                <div className="flex h-12 w-12 items-center justify-center rounded-full bg-muted">
                  <ListChecks
                    className="h-6 w-6 text-muted-foreground"
                    aria-hidden="true"
                  />
                </div>
                <div className="space-y-1">
                  <p className="text-sm font-medium">Пока задач нет</p>
                  <p className="text-sm text-muted-foreground">
                    Добавьте первую задачу — она появится здесь.
                  </p>
                </div>
              </div>
            ) : (
              <ul className="flex flex-col gap-2">
                {tasks.map((task) => (
                  <li
                    key={task.id}
                    className="flex items-center gap-3 rounded-lg border border-border/80 px-3 py-2"
                  >
                    <Checkbox
                      checked={task.done}
                      onCheckedChange={() => toggleTask(task.id)}
                      aria-label={
                        task.done
                          ? `Снять отметку с задачи: ${task.text}`
                          : `Отметить задачу выполненной: ${task.text}`
                      }
                    />
                    <span
                      className={cn(
                        "flex-1 break-words text-sm",
                        task.done && "text-muted-foreground line-through"
                      )}
                    >
                      {task.text}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 shrink-0 text-muted-foreground"
                      onClick={() => removeTask(task.id)}
                      aria-label={`Удалить задачу: ${task.text}`}
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
