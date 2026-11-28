export type SmartExpenseCategory =
  | "Food"
  | "Transport"
  | "Shopping"
  | "Bills"
  | "Health"
  | "Salary"
  | "Transfer"
  | "Other";

export type SmartWorkoutMuscle =
  | "Chest"
  | "Back"
  | "Legs"
  | "Shoulders"
  | "Arms"
  | "Neck"
  | "Core"
  | "Cardio"
  | "Full Body";

export interface SmartExpenseResult {
  module: "expense";
  type: "debit" | "credit";
  amount: number;
  category: SmartExpenseCategory;
  tags: string[];
  merchant: string | null;
  note: string;
}

export interface SmartWorkoutResult {
  module: "workout";
  exercise: string;
  muscleGroup: SmartWorkoutMuscle;
  sets: number | null;
  reps: number | null;
  weightKg: number | null;
  durationMin: number | null;
  tags: string[];
  note: string;
}

export interface SmartTaskResult {
  module: "task";
  title: string;
  priority: "p1" | "p2" | "p3" | "p4";
  dueToday: boolean;
  tags: string[];
  note: string;
}

export interface SmartNoteResult {
  module: "note";
  title: string;
  content: string;
  tags: string[];
}

export interface SmartUnknownResult {
  module: "unknown";
  error: string;
}

export type SmartParseResult =
  | SmartExpenseResult
  | SmartWorkoutResult
  | SmartTaskResult
  | SmartNoteResult
  | SmartUnknownResult;

const VALID_EXPENSE_CATEGORIES: SmartExpenseCategory[] = [
  "Food",
  "Transport",
  "Shopping",
  "Bills",
  "Health",
  "Salary",
  "Transfer",
  "Other",
];

const VALID_WORKOUT_MUSCLES: SmartWorkoutMuscle[] = [
  "Chest",
  "Back",
  "Legs",
  "Shoulders",
  "Arms",
  "Neck",
  "Core",
  "Cardio",
  "Full Body",
];

export type SmartParsedItem =
  | SmartExpenseResult
  | SmartWorkoutResult
  | SmartTaskResult
  | SmartNoteResult;

export function buildSmartAssistantPrompt(userInput: string): string {
  return `You are a smart personal assistant for Daystack, a personal utility hub with Expense Tracker, Workout Tracker, To-Do Tracker, and Notes & Knowledge Base.
Analyze the user's input and classify it as "expense", "workout", "task", or "note" (or multiple entries separated by commas, "and", or newlines).
Return ONLY valid JSON matching either a single object OR { "entries": [ ... ] } containing objects matching these schemas:
1. EXPENSE / INCOME / BANK SMS:
{
  "module": "expense",
  "type": "debit" | "credit",
  "amount": number,
  "category": "Food" | "Transport" | "Shopping" | "Bills" | "Health" | "Salary" | "Transfer" | "Other",
  "tags": ["lowercase", "tags"],
  "merchant": string | null,
  "note": string
}
2. WORKOUT / EXERCISE:
{
  "module": "workout",
  "exercise": string,
  "muscleGroup": "Chest" | "Back" | "Legs" | "Shoulders" | "Arms" | "Neck" | "Core" | "Cardio" | "Full Body",
  "sets": number | null,
  "reps": number | null,
  "weightKg": number | null,
  "durationMin": number | null,
  "tags": ["lowercase", "tags"],
  "note": string
}
3. TO-DO TASK:
{
  "module": "task",
  "title": string,
  "priority": "p1" | "p2" | "p3" | "p4",
  "dueToday": boolean,
  "tags": ["lowercase", "tags"],
  "note": string
}
4. QUICK NOTE:
{
  "module": "note",
  "title": string,
  "content": string,
  "tags": ["lowercase", "tags"]
}
Rules:
- Short natural shorthand like "coffee 30" or "petrol 300" is a debit expense with amount 30 / 300 and merchant "Coffee" / "Petrol".
- Prompts starting with "todo:", "task:", or reminders are "task".
- Prompts starting with "note:", "memo:", or "idea:" are "note".
- If multiple items are entered, return { "entries": [ ... ] } with one item each.
- Keep tags short (1-2 words, lowercase, max 3 tags).
- If the input cannot be understood as any of the four, return: { "module": "unknown", "error": "Could not parse input" }.
User input: "${userInput.replaceAll('"', '\\"')}"`;
}

function normalizeTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const clean: string[] = [];
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const tag = item.trim().toLowerCase().replace(/\s+/g, "-");
    if (tag && !clean.includes(tag)) {
      clean.push(tag);
    }
    if (clean.length >= 3) break;
  }
  return clean;
}

export function validateSmartParseResult(raw: unknown): SmartParseResult {
  if (!raw || typeof raw !== "object") {
    return { module: "unknown", error: "Could not parse input" };
  }
  const obj = raw as Record<string, unknown>;

  if (obj.module === "expense") {
    const amount = Number(obj.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return { module: "unknown", error: "Could not extract a valid amount" };
    }
    const category = VALID_EXPENSE_CATEGORIES.includes(
      obj.category as SmartExpenseCategory
    )
      ? (obj.category as SmartExpenseCategory)
      : "Other";
    const type = obj.type === "credit" ? "credit" : "debit";
    const merchant =
      typeof obj.merchant === "string" && obj.merchant.trim()
        ? obj.merchant.trim()
        : null;
    const note =
      typeof obj.note === "string" && obj.note.trim()
        ? obj.note.trim()
        : merchant ?? "Smart Entry";
    return {
      module: "expense",
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      tags: normalizeTags(obj.tags),
      merchant,
      note,
    };
  }

  if (obj.module === "workout") {
    const exercise =
      typeof obj.exercise === "string" ? obj.exercise.trim() : "";
    if (!exercise) {
      return { module: "unknown", error: "Could not identify exercise name" };
    }
    const muscleGroup = VALID_WORKOUT_MUSCLES.includes(
      obj.muscleGroup as SmartWorkoutMuscle
    )
      ? (obj.muscleGroup as SmartWorkoutMuscle)
      : "Full Body";
    const toPosOrNull = (v: unknown) => {
      if (v === null || v === undefined || v === "") return null;
      const n = Number(v);
      return Number.isFinite(n) && n > 0 ? Math.round(n * 10) / 10 : null;
    };
    return {
      module: "workout",
      exercise,
      muscleGroup,
      sets: toPosOrNull(obj.sets),
      reps: toPosOrNull(obj.reps),
      weightKg: toPosOrNull(obj.weightKg),
      durationMin: toPosOrNull(obj.durationMin),
      tags: normalizeTags(obj.tags),
      note:
        typeof obj.note === "string" && obj.note.trim()
          ? obj.note.trim()
          : exercise,
    };
  }

  if (obj.module === "task") {
    const title = typeof obj.title === "string" ? obj.title.trim() : "";
    if (!title) {
      return { module: "unknown", error: "Could not identify task title" };
    }
    const prio =
      obj.priority === "p1" ||
      obj.priority === "p2" ||
      obj.priority === "p3" ||
      obj.priority === "p4"
        ? obj.priority
        : "p3";
    return {
      module: "task",
      title,
      priority: prio,
      dueToday: Boolean(obj.dueToday),
      tags: normalizeTags(obj.tags),
      note: typeof obj.note === "string" ? obj.note.trim() : "",
    };
  }

  if (obj.module === "note") {
    const title =
      typeof obj.title === "string" && obj.title.trim()
        ? obj.title.trim()
        : "Quick Note";
    const content = typeof obj.content === "string" ? obj.content.trim() : "";
    if (!content && title === "Quick Note") {
      return { module: "unknown", error: "Could not extract note content" };
    }
    return {
      module: "note",
      title,
      content: content || title,
      tags: normalizeTags(obj.tags),
    };
  }

  return {
    module: "unknown",
    error:
      typeof obj.error === "string" && obj.error.trim()
        ? obj.error.trim()
        : "Could not parse input",
  };
}

// ============================================================================
// Offline Deterministic Rule + Regex Fallback Parser
// ============================================================================

const WORKOUT_KEYWORDS: Array<{
  pattern: RegExp;
  canonical?: string;
  muscle: SmartWorkoutMuscle;
}> = [
  { pattern: /\b(bench\s*press|incline\s*press|chest\s*press|pec\s*deck|chest\s*fly|push[-\s]*ups?)\b/i, muscle: "Chest" },
  { pattern: /\b(deadlift|pull[-\s]*ups?|chin[-\s]*ups?|lat\s*pulldown|barbell\s*row|cable\s*row|t-bar|face\s*pull|rows?)\b/i, muscle: "Back" },
  { pattern: /\b(squat|leg\s*press|leg\s*extension|leg\s*curl|rdl|romanian|hip\s*thrust|lunge|calf|calves|split\s*squat)\b/i, muscle: "Legs" },
  { pattern: /\b(overhead\s*press|ohp|shoulder\s*press|lateral\s*raise|arnold\s*press|rear\s*delt)\b/i, muscle: "Shoulders" },
  { pattern: /\b(neck\s*curl|neck\s*flexion|neck\s*extension|neck\s*harness|neck\s*bridge|neck\s*hold|chin\s*tuck|neck\s*rotation|neck)\b/i, muscle: "Neck" },
  { pattern: /\b(bicep|hammer\s*curl|preacher\s*curl|curl|tricep|pushdown|skullcrusher|dips?)\b/i, muscle: "Arms" },
  { pattern: /\b(plank|crunch|leg\s*raise|ab\s*wheel|sit[-\s]*ups?|core)\b/i, muscle: "Core" },
  { pattern: /\b(ran|run|running|jog|jogging|cycling|cycle|bike|biked|rowing|row\s*machine|swim|swimming|walk|walked|hiit|treadmill|cardio|jump\s*rope)\b/i, muscle: "Cardio" },
  { pattern: /\b(burpees?|clean\s*&?\s*press|thruster|sled|kettlebell\s*swing)\b/i, muscle: "Full Body" },
];

const EXPENSE_CATEGORY_KEYWORDS: Array<{
  pattern: RegExp;
  category: SmartExpenseCategory;
}> = [
  { pattern: /\b(swiggy|zomato|uber\s*eats|coffee|cafe|starbucks|tea|chai|lunch|dinner|breakfast|food|restaurant|pizza|burger|grocery|groceries|blinkit|zepto|instamart|dmart|bakery)\b/i, category: "Food" },
  { pattern: /\b(uber|ola|rapido|fuel|petrol|diesel|shell|hpcl|bpcl|metro|bus|train|irctc|flight|indigo|parking|toll|cab|taxi|transport)\b/i, category: "Transport" },
  { pattern: /\b(amazon|flipkart|myntra|ajio|nykaa|zara|mall|shoes|clothing|shopping|electronics|apple|store)\b/i, category: "Shopping" },
  { pattern: /\b(electricity|bescom|water\s*bill|gas|wifi|broadband|airtel|jio|vi|recharge|rent|maintenance|netflix|spotify|prime|bill|utility|insurance|emi)\b/i, category: "Bills" },
  { pattern: /\b(pharmacy|apollo|medplus|1mg|pharmeasy|doctor|clinic|hospital|dental|health|medicine|protein|creatine|supplement)\b/i, category: "Health" },
  { pattern: /\b(salary|payroll|stipend|freelance|dividend|interest\s*credited|bonus|refund|cashback)\b/i, category: "Salary" },
  { pattern: /\b(transfer|neft|imps|rtgs|self|sent\s*to\s*bank)\b/i, category: "Transfer" },
];

const CREDIT_HINT_RE = /\b(credited|received|deposited|salary|refund|cashback|got\s+paid|earned)\b/i;
const EXPENSE_HINT_RE =
  /\b(debited|credited|spent|paid|bought|purchased|rs\.?|inr|₹|\$|€|£|upi|vpa|a\/c|acct|txn|bank|neft|imps|card|sent|received)\b/i;

function titleCase(str: string): string {
  return str
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

function cleanMerchantCandidate(raw: string): string {
  return raw
    .replace(/\b(on|via|using|ref|no|id|avl|bal|balance|upi|txn)\b.*$/i, "")
    .replace(/[^a-zA-Z0-9@._&\-\s]/g, "")
    .trim()
    .slice(0, 48);
}

export function parseSmartEntryOffline(input: string): SmartParseResult {
  const text = input.trim();
  if (!text) {
    return { module: "unknown", error: "Please enter a sentence or SMS to parse." };
  }

  // 0a. Explicit Note / Memo / Idea intent
  const notePrefix = /^(?:note|memo|idea|jot)\s*[:\-]\s*(.+)$/i.exec(text);
  if (notePrefix) {
    const rawBody = notePrefix[1].trim();
    const inlineTags = Array.from(rawBody.matchAll(/#([a-z0-9_-]+)/gi)).map(
      (m) => m[1].toLowerCase()
    );
    const cleanedBody = rawBody.replace(/#[a-z0-9_-]+/gi, "").trim();
    const firstSentence = cleanedBody.split(/[\n.]/)[0]?.trim() || "Quick Note";
    return {
      module: "note",
      title: firstSentence.slice(0, 60),
      content: cleanedBody || rawBody,
      tags: inlineTags.slice(0, 3),
    };
  }

  // 0b. Explicit To-Do / Task / Reminder intent
  const taskPrefix = /^(?:todo|task|remind(?:\s+me)?(?:\s+to)?)\s*[:\-]?\s+(.+)$/i.exec(text);
  if (taskPrefix) {
    const rawTask = taskPrefix[1].trim();
    const inlineTags = Array.from(rawTask.matchAll(/#([a-z0-9_-]+)/gi)).map(
      (m) => m[1].toLowerCase()
    );
    const prioMatch = /\b(p[1-4]|urgent|high)\b/i.exec(rawTask);
    const priority: "p1" | "p2" | "p3" | "p4" = prioMatch
      ? prioMatch[1].toLowerCase() === "urgent" ||
        prioMatch[1].toLowerCase() === "p1"
        ? "p1"
        : prioMatch[1].toLowerCase() === "high" ||
            prioMatch[1].toLowerCase() === "p2"
          ? "p2"
          : prioMatch[1].toLowerCase() === "p4"
            ? "p4"
            : "p3"
      : "p3";
    const dueToday = /\b(today|tonight|asap|urgent)\b/i.test(rawTask);
    const cleanedTitle = rawTask
      .replace(/#[a-z0-9_-]+/gi, "")
      .replace(/\b(p[1-4])\b/gi, "")
      .replace(/\s+/g, " ")
      .trim();
    return {
      module: "task",
      title: cleanedTitle || rawTask,
      priority,
      dueToday,
      tags: inlineTags.slice(0, 3),
      note: "",
    };
  }

  // 1. Detect workout intent if exercise keyword or sets×reps pattern exists
  const setsXRepsMatch = text.match(/(\d+)\s*[x×]\s*(\d+)/i);
  const explicitSetsMatch = text.match(/(\d+)\s*sets?\b/i);
  const explicitRepsMatch = text.match(/(\d+)\s*reps?\b/i);
  const weightMatch = text.match(/(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)\b/i);
  const durationMatch = text.match(/(\d+(?:\.\d+)?)\s*(min|mins|minutes?|hrs?|hours?)\b/i);
  const distanceMatch = text.match(/(\d+(?:\.\d+)?)\s*(km|kms|mi|miles?|m)\b/i);

  const matchedWorkoutRule = WORKOUT_KEYWORDS.find((k) => k.pattern.test(text));
  const looksLikeWorkout =
    Boolean(matchedWorkoutRule) ||
    Boolean(setsXRepsMatch) ||
    Boolean(weightMatch) ||
    (Boolean(explicitSetsMatch) && Boolean(explicitRepsMatch)) ||
    (Boolean(durationMatch) && Boolean(distanceMatch));

  const looksLikeFinanceSms =
    /\b(debited|credited|a\/c|acct|vpa|upi|avl\s*bal|rs\.?|inr|₹)\b/i.test(text);

  if (looksLikeWorkout && !looksLikeFinanceSms) {
    let sets: number | null = setsXRepsMatch
      ? Number(setsXRepsMatch[1])
      : explicitSetsMatch
      ? Number(explicitSetsMatch[1])
      : null;
    let reps: number | null = setsXRepsMatch
      ? Number(setsXRepsMatch[2])
      : explicitRepsMatch
      ? Number(explicitRepsMatch[1])
      : null;

    if (sets === null && reps !== null) sets = 1;
    if (reps === null && sets !== null) reps = null;

    let weightKg: number | null = null;
    if (weightMatch) {
      const val = Number(weightMatch[1]);
      const unit = weightMatch[2].toLowerCase();
      weightKg = unit.startsWith("lb") || unit.startsWith("pound")
        ? Math.round(val * 0.453592 * 10) / 10
        : Math.round(val * 10) / 10;
    }

    let durationMin: number | null = null;
    if (durationMatch) {
      const val = Number(durationMatch[1]);
      const unit = durationMatch[2].toLowerCase();
      durationMin = unit.startsWith("hr") || unit.startsWith("hour")
        ? Math.round(val * 60)
        : Math.round(val);
    }

    // Extract clean exercise name by stripping numbers/units/connectors
    let exerciseRaw = text
      .replace(/(\d+)\s*[x×]\s*(\d+)/gi, "")
      .replace(/(\d+)\s*sets?\b/gi, "")
      .replace(/(\d+)\s*reps?\b/gi, "")
      .replace(/(\d+(?:\.\d+)?)\s*(kg|kgs|lbs?|pounds?)\b/gi, "")
      .replace(/(\d+(?:\.\d+)?)\s*(min|mins|minutes?|hrs?|hours?)\b/gi, "")
      .replace(/(\d+(?:\.\d+)?)\s*(km|kms|mi|miles?)\b/gi, "")
      .replace(/\b(did|logged|for|of|in|at|with|@|and)\b/gi, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (!exerciseRaw && matchedWorkoutRule) {
      const m = text.match(matchedWorkoutRule.pattern);
      exerciseRaw = m ? m[0] : "Workout Exercise";
    }
    if (!exerciseRaw) {
      exerciseRaw = "Workout Exercise";
    }

    // Normalize common cardio past-tense verbs cleanly
    if (/^(ran|run)$/i.test(exerciseRaw)) exerciseRaw = "Running";
    if (/^(cycled|cycle|biked|bike)$/i.test(exerciseRaw)) exerciseRaw = "Cycling";
    if (/^(swam|swim)$/i.test(exerciseRaw)) exerciseRaw = "Swimming";
    if (/^(walked|walk)$/i.test(exerciseRaw)) exerciseRaw = "Walking";

    const muscleGroup: SmartWorkoutMuscle =
      matchedWorkoutRule?.muscle ??
      (durationMin && !weightKg && !reps ? "Cardio" : "Full Body");

    const tags = normalizeTags([
      muscleGroup.toLowerCase(),
      muscleGroup === "Cardio" ? "endurance" : "strength",
    ]);

    return {
      module: "workout",
      exercise: titleCase(exerciseRaw),
      muscleGroup,
      sets,
      reps,
      weightKg,
      durationMin,
      tags,
      note: text,
    };
  }

  // 2. Detect expense / income / UPI SMS / shorthand ("coffee 30", "petrol 300")
  const currencyAmountMatch =
    text.match(/(?:rs\.?|inr|₹|\$|€|£)\s*([0-9][0-9,]*(?:\.\d{1,2})?)/i) ??
    text.match(/([0-9][0-9,]*(?:\.\d{1,2})?)\s*(?:rs\.?|inr|rupees?)/i);

  const matchedCat = EXPENSE_CATEGORY_KEYWORDS.find((c) => c.pattern.test(text));
  const standaloneNumberMatch = text.match(/\b(\d+(?:\.\d{1,2})?)\b/);
  const hasDescriptiveText = /[a-zA-Z]{2,}/.test(
    text.replace(/\b(\d+(?:\.\d{1,2})?)\b/g, "").trim()
  );
  const looksLikeExpense =
    Boolean(currencyAmountMatch) ||
    EXPENSE_HINT_RE.test(text) ||
    Boolean(matchedCat) ||
    (Boolean(standaloneNumberMatch) && hasDescriptiveText);

  const amountStr =
    currencyAmountMatch?.[1] ??
    (looksLikeExpense ? standaloneNumberMatch?.[1] : undefined);
  const amount = amountStr ? Number(amountStr.replace(/,/g, "")) : NaN;

  if (Number.isFinite(amount) && amount > 0 && looksLikeExpense) {
    const type: "debit" | "credit" = CREDIT_HINT_RE.test(text)
      ? "credit"
      : "debit";

    let category: SmartExpenseCategory =
      matchedCat?.category ?? (type === "credit" ? "Salary" : "Other");
    if (type === "credit" && category === "Other") {
      category = "Salary";
    }

    // Try extracting VPA or merchant after at / to / from / for / on, or fallback to shorthand text
    const vpaMatch = text.match(/([a-zA-Z0-9._-]+@[a-zA-Z0-9._-]+)/);
    const merchantPrepMatch = text.match(
      /\b(?:at|to|from|for|merchant)\s+([a-zA-Z0-9][a-zA-Z0-9@._&\-\s]{1,40})/i
    );
    let merchant: string | null = null;
    if (merchantPrepMatch) {
      const cleaned = cleanMerchantCandidate(merchantPrepMatch[1]);
      if (cleaned) merchant = cleaned;
    } else if (vpaMatch) {
      merchant = vpaMatch[1];
    } else if (!looksLikeFinanceSms) {
      const shorthandLabel = text
        .replace(/(?:rs\.?|inr|₹|\$|€|£)\s*[0-9][0-9,]*(?:\.\d{1,2})?/gi, "")
        .replace(/\b\d+(?:\.\d{1,2})?\b/g, "")
        .replace(/\b(spent|paid|bought|for|on|rs|inr|rupees?)\b/gi, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (shorthandLabel) {
        merchant = titleCase(shorthandLabel.slice(0, 48));
      }
    }

    const tags = normalizeTags([
      category.toLowerCase(),
      /\b(upi|vpa)\b/i.test(text) ? "upi" : "",
      looksLikeFinanceSms ? "bank-sms" : "",
    ]);

    return {
      module: "expense",
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      tags,
      merchant,
      note: text,
    };
  }

  return { module: "unknown", error: "Could not parse input" };
}

export function validateSmartParseBatchResult(raw: unknown): {
  entries: SmartParsedItem[];
  unknownError?: string;
} {
  if (Array.isArray(raw)) {
    const entries = raw
      .map((item) => validateSmartParseResult(item))
      .filter((r): r is SmartParsedItem => r.module !== "unknown");
    return entries.length > 0
      ? { entries }
      : { entries: [], unknownError: "Could not parse input" };
  }

  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    if (Array.isArray(obj.entries)) {
      const entries = obj.entries
        .map((item) => validateSmartParseResult(item))
        .filter((r): r is SmartParsedItem => r.module !== "unknown");
      return entries.length > 0
        ? { entries }
        : { entries: [], unknownError: "Could not parse input" };
    }
  }

  const single = validateSmartParseResult(raw);
  if (single.module === "unknown") {
    return { entries: [], unknownError: single.error };
  }
  return { entries: [single] };
}

export function parseSmartEntryBatchOffline(input: string): {
  entries: SmartParsedItem[];
  unknownError?: string;
} {
  const trimmed = input.trim();
  if (!trimmed) {
    return {
      entries: [],
      unknownError: "Please enter a sentence or SMS to parse.",
    };
  }

  const looksLikeSingleBankSms =
    /\b(debited|credited|a\/c|acct|vpa|avl\s*bal|ref\s*no|utr)\b/i.test(
      trimmed
    ) && !trimmed.includes("\n");

  if (!looksLikeSingleBankSms) {
    // Split on newlines, semicolons, or commas (preserving thousands commas like 1,200)
    const parts = trimmed
      .split(/\r?\n|;|,(?!\d{3}\b)|\band\b/i)
      .map((p) => p.trim())
      .filter(Boolean);

    if (parts.length > 1) {
      const parsedItems = parts
        .map((part) => parseSmartEntryOffline(part))
        .filter((r): r is SmartParsedItem => r.module !== "unknown");
      if (parsedItems.length > 0) {
        return { entries: parsedItems };
      }
    }
  }

  const single = parseSmartEntryOffline(trimmed);
  if (single.module === "unknown") {
    return { entries: [], unknownError: single.error };
  }
  return { entries: [single] };
}
