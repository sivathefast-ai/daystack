"use client";

import { Pause, Play, Timer } from "lucide-react";
import { useCallback, useState } from "react";
import { Badge, Button } from "@/components/ui";
import {
  addHobbyMilestone,
  addHobbyMilestoneCheckItem,
  addHobbyProfile,
  addProjectSection,
  addSubtaskToTask,
  addTask,
  addTaskProject,
  deleteHobbyMilestone,
  deleteHobbyMilestoneCheckItem,
  deleteHobbyProfile,
  deleteHobbySession,
  deleteSubtaskFromTask,
  deleteTask,
  deleteTaskProject,
  duplicateTask,
  importTodoHobbyBackup,
  loadSampleHobbySessions,
  logHobbySession,
  recordFocusSession,
  resetTodoHobbyData,
  setTaskStatus,
  toggleHobbyMilestoneCheckItem,
  toggleHobbySkipDate,
  toggleProjectSectionCollapsed,
  toggleSubtaskCompleted,
  toggleTaskCompleted,
  updateHobbyMilestone,
  updateHobbyProfile,
  updateTask,
  updateTodoHobbyPreferences,
  useTodoHobbyState,
  useTodoTodayIsoDate,
} from "../storage/store";
import type { TodoHobbyNavSection, TodoTask } from "../types/tracker";
import { AnalyticsView } from "./analytics/analytics-view";
import { CalendarMatrixView } from "./calendar/calendar-matrix-view";
import { DashboardView } from "./dashboard/dashboard-view";
import { HobbiesView } from "./hobbies/hobbies-view";
import { SettingsView } from "./settings/settings-view";
import { TodoHobbyShell } from "./shell/todo-hobby-shell";
import { TaskEditorModal } from "./tasks/task-editor-modal";
import { TasksView } from "./tasks/tasks-view";
import { FocusTimerView, formatMmSs } from "./timer/focus-timer-view";
import {
  type FocusTargetType,
  useFocusTimer,
} from "./timer/use-focus-timer";

export function TodoHobbyTrackerView() {
  const { data, isHydrated } = useTodoHobbyState();
  const todayIso = useTodoTodayIsoDate();

  const [activeSection, setActiveSection] =
    useState<TodoHobbyNavSection>("dashboard");

  // Task Modal State
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalKey, setTaskModalKey] = useState(0);
  const [editingTask, setEditingTask] = useState<TodoTask | null>(null);
  const [defaultProjectId, setDefaultProjectId] = useState("proj-inbox");
  const [initialDueDate, setInitialDueDate] = useState<string | undefined>(
    undefined
  );

  // External Hobby Log Trigger (used by Shell header or Dashboard cards)
  const [externalLogHobbyId, setExternalLogHobbyId] = useState<string | null>(
    null
  );

  const handleRecordFocus = useCallback(
    (input: {
      mode: "pomodoro" | "stopwatch";
      targetType: FocusTargetType;
      targetId?: string;
      durationMinutes: number;
      todayIso: string;
      notes?: string;
    }) => {
      recordFocusSession(input);
    },
    []
  );

  const focusTimer = useFocusTimer({
    preferences: data.preferences,
    todayIso,
    onRecordCompleted: handleRecordFocus,
  });

  const activeTasksCount = data.tasks.filter(
    (t) => t.status !== "done"
  ).length;

  function handleOpenNewTask(projectId = "proj-inbox", dueDateIso?: string) {
    setEditingTask(null);
    setDefaultProjectId(projectId);
    setInitialDueDate(dueDateIso);
    setTaskModalKey((k) => k + 1);
    setTaskModalOpen(true);
  }

  function handleEditTask(task: TodoTask) {
    setEditingTask(task);
    setDefaultProjectId(task.projectId);
    setInitialDueDate(undefined);
    setTaskModalKey((k) => k + 1);
    setTaskModalOpen(true);
  }

  function handleTriggerHobbyLog(hobbyId?: string) {
    const targetId = hobbyId ?? data.hobbies[0]?.id ?? null;
    if (!targetId) {
      setActiveSection("hobbies");
      return;
    }
    setActiveSection("hobbies");
    setExternalLogHobbyId(targetId);
  }

  function handleStartFocusForTarget(targetType: FocusTargetType, id: string) {
    focusTimer.setTarget(targetType, id, true);
    setActiveSection("timer");
  }

  const timerHasProgress =
    focusTimer.state.isRunning ||
    focusTimer.state.elapsedSeconds > 0 ||
    (focusTimer.state.mode === "pomodoro" &&
      focusTimer.state.remainingSeconds < focusTimer.state.totalPhaseSeconds);

  const activeTargetLabel =
    focusTimer.state.targetType === "task"
      ? data.tasks.find((t) => t.id === focusTimer.state.targetId)?.title ??
        "Task Focus"
      : focusTimer.state.targetType === "hobby"
        ? data.hobbies.find((h) => h.id === focusTimer.state.targetId)?.name ??
          "Hobby Practice"
        : "Focus Timer";

  const liveFocusBanner =
    activeSection !== "timer" && timerHasProgress ? (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-xl)] border border-[var(--utility-brand-200)] bg-[var(--utility-brand-50)] px-[var(--spacing-lg)] py-[var(--spacing-sm)]">
        <div className="flex flex-wrap items-center gap-2">
          <Timer className="h-4 w-4 text-[var(--utility-brand-700)]" />
          <span className="font-mono type-text-sm-semibold tabular-nums text-[var(--utility-brand-700)]">
            {focusTimer.state.mode === "pomodoro"
              ? formatMmSs(focusTimer.state.remainingSeconds)
              : formatMmSs(focusTimer.state.elapsedSeconds)}
          </span>
          <Badge size="sm" color="brand">
            {focusTimer.state.isRunning ? "Running" : "Paused"}
          </Badge>
          <span className="type-text-xs-medium text-[var(--text-secondary)]">
            {activeTargetLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            hierarchy="secondary-color"
            onClick={focusTimer.startOrPause}
            iconLeading={
              focusTimer.state.isRunning ? (
                <Pause className="h-3.5 w-3.5" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )
            }
          >
            {focusTimer.state.isRunning ? "Pause" : "Resume"}
          </Button>
          <Button
            size="sm"
            hierarchy="primary"
            onClick={() => setActiveSection("timer")}
          >
            Open Timer
          </Button>
        </div>
      </div>
    ) : null;

  return (
    <TodoHobbyShell
      activeSection={activeSection}
      onSectionChange={setActiveSection}
      activeTasksCount={activeTasksCount}
      hobbiesCount={data.hobbies.length}
      onQuickAddTask={() => handleOpenNewTask("proj-inbox")}
      onQuickLogHobby={() => handleTriggerHobbyLog()}
      liveFocusBanner={liveFocusBanner}
    >
      {activeSection === "dashboard" ? (
        <DashboardView
          data={data}
          todayIso={todayIso}
          isHydrated={isHydrated}
          onToggleTask={(taskId) => toggleTaskCompleted(taskId, todayIso)}
          onQuickCreateTask={(input) =>
            addTask({
              title: input.title,
              projectId: "proj-inbox",
              priority: input.priority,
              status: "todo",
              dueDate: input.dueDate,
              tags: [],
              subtasks: [],
              recurrence: { kind: "none" },
              isMyDay: input.isMyDay,
              isTopPriority: false,
            })
          }
          onQuickLogHobby={(input) => logHobbySession(input)}
          onOpenHobbyLogModal={(hobbyId) => handleTriggerHobbyLog(hobbyId)}
          onLoadSampleHobbyLogs={() => loadSampleHobbySessions(todayIso)}
          onNavigate={setActiveSection}
        />
      ) : null}

      {activeSection === "tasks" ? (
        <TasksView
          projects={data.projects}
          tasks={data.tasks}
          todayIso={todayIso}
          defaultLayout={data.preferences.defaultTaskLayout}
          showCompletedTasks={data.preferences.showCompletedTasks}
          onOpenNewTask={handleOpenNewTask}
          onEditTask={handleEditTask}
          onDuplicateTask={(taskId) => duplicateTask(taskId)}
          onDeleteTask={(taskId) => deleteTask(taskId)}
          onToggleTask={(taskId) => toggleTaskCompleted(taskId, todayIso)}
          onSetTaskStatus={(taskId, nextStatus) =>
            setTaskStatus(taskId, nextStatus, todayIso)
          }
          onStartFocusTask={(taskId) =>
            handleStartFocusForTarget("task", taskId)
          }
          onUpdateTask={(taskId, patch) => updateTask(taskId, patch)}
          onToggleSubtask={(taskId, subtaskId) =>
            toggleSubtaskCompleted(taskId, subtaskId)
          }
          onAddSubtask={(taskId, title) => addSubtaskToTask(taskId, title)}
          onDeleteSubtask={(taskId, subtaskId) =>
            deleteSubtaskFromTask(taskId, subtaskId)
          }
          onAddProject={(input) => addTaskProject(input)}
          onDeleteProject={(projectId) => deleteTaskProject(projectId)}
          onAddSection={(projectId, title) => addProjectSection(projectId, title)}
          onToggleSectionCollapsed={(projectId, sectionId) =>
            toggleProjectSectionCollapsed(projectId, sectionId)
          }
        />
      ) : null}

      {activeSection === "calendar" ? (
        <CalendarMatrixView
          tasks={data.tasks}
          projects={data.projects}
          hobbies={data.hobbies}
          hobbySessions={data.hobbySessions}
          todayIso={todayIso}
          onToggleTask={(taskId) => toggleTaskCompleted(taskId, todayIso)}
          onEditTask={handleEditTask}
          onUpdateTask={(taskId, patch) => updateTask(taskId, patch)}
          onAddTaskForDate={(dateIso) =>
            handleOpenNewTask("proj-inbox", dateIso)
          }
        />
      ) : null}

      {activeSection === "hobbies" ? (
        <HobbiesView
          hobbies={data.hobbies}
          sessions={data.hobbySessions}
          todayIso={todayIso}
          weekStartsOn={data.preferences.weekStartsOn}
          privacyMode={data.preferences.privacyMode}
          externalLogHobbyId={externalLogHobbyId}
          onClearExternalLogHobby={() => setExternalLogHobbyId(null)}
          onAddHobby={(input) => addHobbyProfile(input)}
          onUpdateHobby={(hobbyId, patch) => updateHobbyProfile(hobbyId, patch)}
          onDeleteHobby={(hobbyId) => deleteHobbyProfile(hobbyId)}
          onLogSession={(input) => logHobbySession(input)}
          onDeleteSession={(sessionId) => deleteHobbySession(sessionId)}
          onLoadSampleLogs={() => loadSampleHobbySessions(todayIso)}
          onStartFocusHobby={(hobbyId) =>
            handleStartFocusForTarget("hobby", hobbyId)
          }
          onToggleSkipDate={(hobbyId, dateIso) =>
            toggleHobbySkipDate(hobbyId, dateIso)
          }
          onAddMilestone={(hobbyId, input) => addHobbyMilestone(hobbyId, input)}
          onUpdateMilestoneValue={(hobbyId, milestoneId, nextVal) =>
            updateHobbyMilestone(hobbyId, milestoneId, {
              currentValue: nextVal,
            })
          }
          onDeleteMilestone={(hobbyId, milestoneId) =>
            deleteHobbyMilestone(hobbyId, milestoneId)
          }
          onAddChecklistItem={(hobbyId, milestoneId, title) =>
            addHobbyMilestoneCheckItem(hobbyId, milestoneId, title)
          }
          onToggleChecklistItem={(hobbyId, milestoneId, itemId) =>
            toggleHobbyMilestoneCheckItem(hobbyId, milestoneId, itemId)
          }
          onDeleteChecklistItem={(hobbyId, milestoneId, itemId) =>
            deleteHobbyMilestoneCheckItem(hobbyId, milestoneId, itemId)
          }
        />
      ) : null}

      {activeSection === "timer" ? (
        <FocusTimerView
          timer={focusTimer.state}
          tasks={data.tasks}
          hobbies={data.hobbies}
          focusHistory={data.focusHistory}
          preferences={data.preferences}
          todayIso={todayIso}
          onStartOrPause={focusTimer.startOrPause}
          onReset={focusTimer.resetTimer}
          onSwitchMode={focusTimer.switchMode}
          onSwitchPhase={focusTimer.switchPhase}
          onSetTarget={(type, id) => focusTimer.setTarget(type, id, false)}
          onSetNotes={focusTimer.setSessionNotes}
          onFinishAndLog={focusTimer.finishAndLogNow}
          onDismissNotice={focusTimer.dismissNotice}
          onUpdatePreferences={updateTodoHobbyPreferences}
        />
      ) : null}

      {activeSection === "analytics" ? (
        <AnalyticsView data={data} todayIso={todayIso} />
      ) : null}

      {activeSection === "settings" ? (
        <SettingsView
          data={data}
          todayIso={todayIso}
          onUpdatePreferences={updateTodoHobbyPreferences}
          onImportBackup={importTodoHobbyBackup}
          onResetData={(mode) => resetTodoHobbyData(mode, todayIso)}
        />
      ) : null}

      <TaskEditorModal
        key={taskModalKey}
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        task={editingTask}
        projects={data.projects}
        defaultProjectId={defaultProjectId}
        initialDueDate={initialDueDate}
        todayIso={todayIso}
        onSave={(payload) => {
          if (payload.id) {
            const { id, ...patch } = payload;
            updateTask(id, patch);
          } else {
            addTask(payload);
          }
        }}
      />
    </TodoHobbyShell>
  );
}
