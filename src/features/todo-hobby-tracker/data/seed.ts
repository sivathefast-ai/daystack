import type {
  HobbyProfile,
  HobbySessionLog,
  TaskProject,
  TodoTask,
} from "../types/tracker";

const SEED_ISO = "2026-01-01T09:00:00.000Z";

export const SEED_PROJECTS: TaskProject[] = [
  {
    id: "proj-inbox",
    name: "Inbox",
    color: "gray",
    icon: "inbox",
    isSystem: true,
    createdAt: SEED_ISO,
    sections: [],
  },
  {
    id: "proj-personal",
    name: "Personal",
    color: "brand",
    icon: "user",
    createdAt: SEED_ISO,
    sections: [
      { id: "sec-pers-errands", title: "Errands & Home", order: 0 },
      { id: "sec-pers-growth", title: "Self Growth", order: 1 },
    ],
  },
  {
    id: "proj-work",
    name: "Work & Projects",
    color: "blue",
    icon: "briefcase",
    createdAt: SEED_ISO,
    sections: [
      { id: "sec-work-sprint", title: "Current Focus", order: 0 },
      { id: "sec-work-backlog", title: "Backlog", order: 1 },
    ],
  },
];

export const SEED_HOBBIES: HobbyProfile[] = [
  {
    id: "hobby-reading",
    name: "Daily Reading",
    category: "Reading",
    icon: "book",
    color: "orange",
    trackingMode: "quantity",
    unitLabel: "pages",
    targetPerSession: 20,
    weeklyFrequencyTarget: 5,
    description: "Non-fiction & classic novels before bed.",
    streakFreezesRemaining: 2,
    skippedDates: [],
    createdAt: SEED_ISO,
    milestones: [
      {
        id: "ms-reading-1",
        title: "Read Atomic Habits",
        currentValue: 120,
        targetValue: 320,
        unitLabel: "pages",
        completed: false,
        createdAt: SEED_ISO,
        checklist: [
          { id: "chk-r1", title: "Part 1: The Fundamentals", completed: true },
          { id: "chk-r2", title: "Part 2: Make It Obvious", completed: true },
          { id: "chk-r3", title: "Part 3: Make It Attractive", completed: false },
          { id: "chk-r4", title: "Part 4: Make It Easy & Satisfying", completed: false },
        ],
      },
    ],
  },
  {
    id: "hobby-guitar",
    name: "Guitar Practice",
    category: "Music",
    icon: "music",
    color: "brand",
    trackingMode: "time",
    unitLabel: "mins",
    targetPerSession: 30,
    weeklyFrequencyTarget: 4,
    description: "Chord transitions, fingerstyle drills, and learning full songs.",
    streakFreezesRemaining: 2,
    skippedDates: [],
    createdAt: SEED_ISO,
    milestones: [
      {
        id: "ms-guitar-1",
        title: "Master Blackbird (Fingerstyle)",
        currentValue: 45,
        targetValue: 100,
        unitLabel: "%",
        completed: false,
        createdAt: SEED_ISO,
        checklist: [
          { id: "chk-g1", title: "Intro & Verse Pattern", completed: true },
          { id: "chk-g2", title: "Bridge Transition", completed: false },
          { id: "chk-g3", title: "Full Tempo Playthrough", completed: false },
        ],
      },
    ],
  },
  {
    id: "hobby-sketching",
    name: "Daily Sketching",
    category: "Creative",
    icon: "palette",
    color: "pink",
    trackingMode: "habit",
    unitLabel: "sketch",
    targetPerSession: 1,
    weeklyFrequencyTarget: 3,
    description: "Quick 15-minute gesture studies and urban ink sketches.",
    streakFreezesRemaining: 1,
    skippedDates: [],
    createdAt: SEED_ISO,
    milestones: [
      {
        id: "ms-sketch-1",
        title: "30-Day Sketchbook Challenge",
        currentValue: 8,
        targetValue: 30,
        unitLabel: "sketches",
        completed: false,
        createdAt: SEED_ISO,
        checklist: [],
      },
    ],
  },
];

export function buildStarterTasks(todayIso: string): TodoTask[] {
  const tomorrow = new Date(`${todayIso}T12:00:00`);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const tomorrowIso = tomorrow.toISOString().slice(0, 10);

  return [
    {
      id: "task-seed-1",
      title: "Plan top 3 priorities for the week",
      notes: "Review calendar deadlines and pick realistic daily goals.",
      projectId: "proj-personal",
      sectionId: "sec-pers-growth",
      priority: "p1",
      status: "todo",
      dueDate: todayIso,
      dueTime: "09:30",
      estimatedMinutes: 20,
      timeSpentMinutes: 0,
      tags: ["planning", "focus"],
      isMyDay: true,
      isTopPriority: true,
      isUrgent: true,
      isImportant: true,
      recurrence: { kind: "none" },
      createdAt: SEED_ISO,
      subtasks: [
        { id: "sub-1a", title: "Review project milestones", completed: true },
        { id: "sub-1b", title: "Pick 3 daily MITs", completed: false },
        { id: "sub-1c", title: "Block 30m hobby practice", completed: false },
      ],
    },
    {
      id: "task-seed-2",
      title: "Finish sprint review notes & demo deck",
      projectId: "proj-work",
      sectionId: "sec-work-sprint",
      priority: "p2",
      status: "in_progress",
      dueDate: todayIso,
      estimatedMinutes: 45,
      timeSpentMinutes: 15,
      tags: ["work", "presentation"],
      isMyDay: true,
      isTopPriority: true,
      isUrgent: false,
      isImportant: true,
      recurrence: { kind: "none" },
      createdAt: SEED_ISO,
      subtasks: [
        { id: "sub-2a", title: "Collect screenshots", completed: true },
        { id: "sub-2b", title: "Write summary bullets", completed: false },
      ],
    },
    {
      id: "task-seed-3",
      title: "Pick up groceries & coffee beans",
      projectId: "proj-personal",
      sectionId: "sec-pers-errands",
      priority: "p3",
      status: "todo",
      dueDate: tomorrowIso,
      estimatedMinutes: 25,
      timeSpentMinutes: 0,
      tags: ["errands"],
      isMyDay: false,
      isTopPriority: false,
      isUrgent: false,
      isImportant: false,
      recurrence: { kind: "none" },
      createdAt: SEED_ISO,
      subtasks: [],
    },
    {
      id: "task-seed-4",
      title: "Clean desk & organize cables",
      projectId: "proj-inbox",
      priority: "p4",
      status: "todo",
      estimatedMinutes: 15,
      timeSpentMinutes: 0,
      tags: ["home"],
      isMyDay: false,
      isTopPriority: false,
      recurrence: { kind: "none" },
      createdAt: SEED_ISO,
      subtasks: [],
    },
  ];
}

export function buildSampleHobbySessions(todayIso: string): HobbySessionLog[] {
  const d = (daysAgo: number) => {
    const dt = new Date(`${todayIso}T12:00:00`);
    dt.setDate(dt.getDate() - daysAgo);
    return dt.toISOString().slice(0, 10);
  };

  return [
    {
      id: "hs-sample-1",
      hobbyId: "hobby-reading",
      milestoneId: "ms-reading-1",
      date: d(1),
      durationMinutes: 30,
      quantity: 24,
      moodRating: 5,
      reflection: "Great chapter on environment design and habit cues.",
      source: "manual",
      createdAt: `${d(1)}T21:00:00.000Z`,
    },
    {
      id: "hs-sample-2",
      hobbyId: "hobby-guitar",
      milestoneId: "ms-guitar-1",
      date: d(2),
      durationMinutes: 35,
      moodRating: 4,
      reflection: "Practiced thumb independence at 72 BPM.",
      source: "manual",
      createdAt: `${d(2)}T19:00:00.000Z`,
    },
    {
      id: "hs-sample-3",
      hobbyId: "hobby-sketching",
      milestoneId: "ms-sketch-1",
      date: d(0),
      durationMinutes: 20,
      quantity: 1,
      moodRating: 5,
      reflection: "Loose ink gesture drawings in café notebook.",
      source: "manual",
      createdAt: `${d(0)}T08:30:00.000Z`,
    },
  ];
}
