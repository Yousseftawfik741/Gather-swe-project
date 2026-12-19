export const CHECKLIST_EVENT_TYPES = [
  "WEDDING",
  "BIRTHDAY",
  "ENGAGEMENT",
  "BUSINESS",
  "CONFERENCE",
  "GRADUATION",
  "OTHER"
] as const;

export type ChecklistEventType = typeof CHECKLIST_EVENT_TYPES[number];

type TemplateEntry = {
  templateKey: string;
  title: string;
};

export type ChecklistDefaultTask = TemplateEntry & {
  position: number;
  dueAt: null;
};

const common: readonly TemplateEntry[] = [
  { templateKey: "common.budget", title: "Set the event budget" },
  { templateKey: "common.date", title: "Confirm the event date and time" },
  { templateKey: "common.venue", title: "Confirm the venue" },
  { templateKey: "common.guests", title: "Prepare the guest list" },
  { templateKey: "common.invitations", title: "Send invitations and track RSVPs" },
  { templateKey: "common.services", title: "Confirm required service providers" },
  { templateKey: "common.final-check", title: "Review final arrangements" }
];

const occasion: Record<ChecklistEventType, readonly TemplateEntry[]> = {
  WEDDING: [
    { templateKey: "wedding.ceremony", title: "Plan the ceremony and reception" },
    { templateKey: "wedding.attire", title: "Arrange wedding attire" },
    { templateKey: "wedding.photography", title: "Confirm photography and video" },
    { templateKey: "wedding.catering", title: "Finalize the catering and menu" },
    { templateKey: "wedding.decor", title: "Finalize flowers and decorations" }
  ],
  BIRTHDAY: [
    { templateKey: "birthday.theme", title: "Choose the birthday theme" },
    { templateKey: "birthday.cake", title: "Arrange the birthday cake" },
    { templateKey: "birthday.activities", title: "Plan entertainment and activities" }
  ],
  ENGAGEMENT: [
    { templateKey: "engagement.program", title: "Plan the engagement celebration" },
    { templateKey: "engagement.decor", title: "Arrange flowers and decorations" },
    { templateKey: "engagement.photos", title: "Confirm photography" }
  ],
  BUSINESS: [
    { templateKey: "business.agenda", title: "Finalize the business event agenda" },
    { templateKey: "business.equipment", title: "Confirm presentation equipment" },
    { templateKey: "business.materials", title: "Prepare attendee materials" }
  ],
  CONFERENCE: [
    { templateKey: "conference.speakers", title: "Confirm speakers and sessions" },
    { templateKey: "conference.registration", title: "Prepare attendee registration" },
    { templateKey: "conference.av", title: "Confirm audiovisual requirements" },
    { templateKey: "conference.schedule", title: "Publish the conference schedule" }
  ],
  GRADUATION: [
    { templateKey: "graduation.program", title: "Confirm the graduation program" },
    { templateKey: "graduation.attire", title: "Arrange graduation attire" },
    { templateKey: "graduation.photos", title: "Arrange graduation photography" }
  ],
  OTHER: []
};

export function getChecklistDefaults(
  eventType: ChecklistEventType | null | undefined
): ChecklistDefaultTask[] {
  if (eventType != null && !CHECKLIST_EVENT_TYPES.includes(eventType)) {
    throw new Error("Unsupported event type");
  }

  return [
    ...common,
    ...(eventType == null ? [] : occasion[eventType])
  ].map((entry, index) => ({
    ...entry,
    position: index * 10,
    dueAt: null
  }));
}

export function getMissingChecklistDefaults(
  eventType: ChecklistEventType | null | undefined,
  existingTemplateKeys: Iterable<string | null>
): ChecklistDefaultTask[] {
  const existing = new Set(existingTemplateKeys);

  return getChecklistDefaults(eventType).filter(
    (task) => !existing.has(task.templateKey)
  );
}

export type ChecklistProgressTask = {
  completedAt: Date | null;
  archivedAt: Date | null;
};

export function getChecklistProgress(tasks: readonly ChecklistProgressTask[]) {
  let total = 0;
  let completed = 0;

  for (const task of tasks) {
    if (task.archivedAt !== null) continue;
    total++;
    if (task.completedAt !== null) completed++;
  }

  return {
    total,
    completed,
    remaining: total - completed,
    percentage: total === 0 ? 0 : Math.round(completed * 100 / total)
  };
}
