"use client";

import { Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Input, Modal, Select } from "@/components/ui";
import { createTodoId } from "../../storage/store";
import {
  PRIORITY_META,
  type RecurrenceKind,
  type TaskPriority,
  type TaskProject,
  type TaskSubtask,
  type TodoTask,
} from "../../types/tracker";

interface TaskEditorModalProps {
  open: boolean;
  onClose: () => void;
  task: TodoTask | null;
  projects: TaskProject[];
  defaultProjectId: string;
  initialDueDate?: string;
  todayIso: string;
  onSave: (
    payload: Omit<TodoTask, "id" | "createdAt" | "timeSpentMinutes"> & {
      id?: string;
    }
  ) => void;
}

export function TaskEditorModal({
  open,
  onClose,
  task,
  projects,
  defaultProjectId,
  initialDueDate,
  todayIso,
  onSave,
}: TaskEditorModalProps) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [notes, setNotes] = useState(task?.notes ?? "");
  const [projectId, setProjectId] = useState(
    task?.projectId ?? defaultProjectId ?? "proj-inbox"
  );
  const [sectionId, setSectionId] = useState(task?.sectionId ?? "");
  const [priority, setPriority] = useState<TaskPriority>(
    task?.priority ?? "p3"
  );
  const [dueDate, setDueDate] = useState(
    task?.dueDate ?? initialDueDate ?? todayIso
  );
  const [dueTime, setDueTime] = useState(task?.dueTime ?? "");
  const [estimatedStr, setEstimatedStr] = useState(
    task?.estimatedMinutes ? String(task.estimatedMinutes) : ""
  );
  const [tagsInput, setTagsInput] = useState(
    task?.tags ? task.tags.join(", ") : ""
  );
  const [isMyDay, setIsMyDay] = useState(task?.isMyDay ?? true);
  const [isTopPriority, setIsTopPriority] = useState(
    task?.isTopPriority ?? false
  );
  const [recurrenceKind, setRecurrenceKind] = useState<RecurrenceKind>(
    task?.recurrence.kind ?? "none"
  );
  const [subtasks, setSubtasks] = useState<TaskSubtask[]>(
    () => task?.subtasks.map((s) => ({ ...s })) ?? []
  );
  const [newSubtaskTitle, setNewSubtaskTitle] = useState("");

  const activeProject = projects.find((p) => p.id === projectId);
  const sections = activeProject?.sections ?? [];

  const handleAddSubtask = () => {
    if (!newSubtaskTitle.trim()) return;
    setSubtasks((prev) => [
      ...prev,
      {
        id: createTodoId("sub"),
        title: newSubtaskTitle.trim(),
        completed: false,
      },
    ]);
    setNewSubtaskTitle("");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const tags = tagsInput
      .split(",")
      .map((t) => t.trim().toLowerCase().replace(/^#/, ""))
      .filter(Boolean);

    onSave({
      id: task?.id,
      title: title.trim(),
      notes: notes.trim() || undefined,
      projectId,
      sectionId: sectionId || undefined,
      priority,
      status: task?.status ?? "todo",
      dueDate: dueDate || undefined,
      dueTime: dueTime || undefined,
      estimatedMinutes: estimatedStr ? Number(estimatedStr) : undefined,
      tags,
      subtasks,
      recurrence: { kind: recurrenceKind },
      isMyDay,
      isTopPriority,
      isUrgent: priority === "p1",
      isImportant: priority === "p1" || priority === "p2",
      completedAt: task?.completedAt,
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task ? "Edit Task" : "Create New Task"}
      description="Add priority, list/section, due schedule, recurrence, and checklist subtasks."
      maxWidthClass="max-w-[var(--width-lg)]"
      footer={
        <>
          <Button size="md" hierarchy="secondary-gray" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="todo-task-editor-form"
            size="md"
            hierarchy="primary"
            disabled={!title.trim()}
          >
            {task ? "Save Changes" : "Create Task"}
          </Button>
        </>
      }
    >
      <form
        id="todo-task-editor-form"
        onSubmit={handleSubmit}
        className="flex max-h-[68vh] flex-col gap-[var(--spacing-lg)] overflow-y-auto pr-[var(--spacing-xs)]"
      >
        <Input
          label="Task Title"
          placeholder="e.g., Prepare quarterly slides"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          autoFocus
        />

        <Input
          label="Notes / Description (Optional)"
          placeholder="Key context, links, or next physical action..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-3">
          <Select
            label="List / Project"
            value={projectId}
            onChange={(e) => {
              setProjectId(e.target.value);
              setSectionId("");
            }}
          >
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </Select>

          <Select
            label="Section"
            value={sectionId}
            disabled={sections.length === 0}
            onChange={(e) => setSectionId(e.target.value)}
          >
            <option value="">
              {sections.length === 0 ? "No sections" : "Unsorted"}
            </option>
            {sections.map((s) => (
              <option key={s.id} value={s.id}>
                {s.title}
              </option>
            ))}
          </Select>

          <Select
            label="Priority"
            value={priority}
            onChange={(e) => setPriority(e.target.value as TaskPriority)}
          >
            {(Object.keys(PRIORITY_META) as TaskPriority[]).map((p) => (
              <option key={p} value={p}>
                {PRIORITY_META[p].label}
              </option>
            ))}
          </Select>
        </div>

        <div className="grid gap-[var(--spacing-lg)] sm:grid-cols-4">
          <Input
            label="Due Date"
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
          />
          <Input
            label="Due Time (Opt.)"
            type="time"
            value={dueTime}
            onChange={(e) => setDueTime(e.target.value)}
          />
          <Input
            label="Est. Duration (min)"
            type="number"
            min={1}
            placeholder="25"
            value={estimatedStr}
            onChange={(e) => setEstimatedStr(e.target.value)}
          />
          <Select
            label="Repeat"
            value={recurrenceKind}
            onChange={(e) =>
              setRecurrenceKind(e.target.value as RecurrenceKind)
            }
          >
            <option value="none">No Repeat</option>
            <option value="daily">Daily</option>
            <option value="weekdays">Weekdays</option>
            <option value="weekly">Weekly</option>
            <option value="monthly">Monthly</option>
            <option value="yearly">Yearly</option>
          </Select>
        </div>

        <Input
          label="Tags (Comma-separated)"
          placeholder="e.g., focus, errands, deep-work"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
        />

        <div className="flex flex-wrap gap-[var(--spacing-xl)]">
          <label className="flex items-center gap-[var(--spacing-sm)] type-text-sm-medium text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={isMyDay}
              onChange={(e) => setIsMyDay(e.target.checked)}
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
            <span>Add to My Day / Today</span>
          </label>
          <label className="flex items-center gap-[var(--spacing-sm)] type-text-sm-medium text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={isTopPriority}
              onChange={(e) => setIsTopPriority(e.target.checked)}
              className="h-4 w-4 accent-[var(--bg-brand-solid)]"
            />
            <span>Pin as Top 3 Priority (MIT)</span>
          </label>
        </div>

        {/* Subtasks Editor */}
        <div className="flex flex-col gap-[var(--spacing-md)] rounded-[var(--radius-lg)] border border-[var(--border-secondary)] bg-[var(--bg-secondary)] p-[var(--spacing-lg)]">
          <span className="type-text-sm-semibold text-[var(--text-primary)]">
            Subtasks ({subtasks.filter((s) => s.completed).length}/
            {subtasks.length})
          </span>

          {subtasks.map((st) => (
            <div
              key={st.id}
              className="flex items-center justify-between gap-[var(--spacing-md)] rounded-[var(--radius-md)] bg-[var(--bg-primary)] px-[var(--spacing-md)] py-[var(--spacing-sm)]"
            >
              <label className="flex flex-1 items-center gap-[var(--spacing-sm)] type-text-sm-regular text-[var(--text-primary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={st.completed}
                  onChange={() =>
                    setSubtasks((prev) =>
                      prev.map((item) =>
                        item.id === st.id
                          ? { ...item, completed: !item.completed }
                          : item
                      )
                    )
                  }
                  className="h-4 w-4 accent-[var(--bg-brand-solid)]"
                />
                <span className={st.completed ? "line-through opacity-60" : ""}>
                  {st.title}
                </span>
              </label>
              <button
                type="button"
                onClick={() =>
                  setSubtasks((prev) => prev.filter((item) => item.id !== st.id))
                }
                aria-label="Remove subtask"
                className="text-[var(--fg-quarterary)] hover:text-[var(--fg-error-primary)] cursor-pointer"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          ))}

          <div className="flex items-center gap-[var(--spacing-sm)]">
            <div className="flex-1">
              <Input
                inputSize="sm"
                placeholder="Add subtask step..."
                value={newSubtaskTitle}
                onChange={(e) => setNewSubtaskTitle(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleAddSubtask();
                  }
                }}
              />
            </div>
            <Button
              size="sm"
              hierarchy="secondary-gray"
              onClick={handleAddSubtask}
              iconLeading={<Plus className="h-4 w-4" aria-hidden="true" />}
            >
              Add Step
            </Button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
