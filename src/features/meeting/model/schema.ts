import { z } from "zod";
import type { Meeting } from "./types";

const participantSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string().optional(),
});

const agendaItemSchema = z.object({
  id: z.string(),
  title: z.string(),
  owner: z.string(),
  minutes: z.number(),
  note: z.string(),
});

const actionItemSchema = z.object({
  id: z.string(),
  description: z.string(),
  owner: z.string(),
  dueDate: z.string(),
});

const metaSchema = z.object({
  subject: z.string(),
  date: z.string(),
  startTime: z.string(),
  targetMinutes: z.number(),
  location: z.string(),
  link: z.string(),
});

export const meetingSchema = z.object({
  meta: metaSchema,
  participants: z.array(participantSchema),
  agenda: z.array(agendaItemSchema),
  actions: z.array(actionItemSchema),
});

export function emptyMeeting(): Meeting {
  return {
    meta: {
      subject: "",
      date: "",
      startTime: "09:00",
      targetMinutes: 30,
      location: "",
      link: "",
    },
    participants: [],
    agenda: [],
    actions: [],
  };
}

/** Returns null when the stored draft is stale or corrupt, so the app starts clean. */
export function parseStoredMeeting(value: unknown): Meeting | null {
  const result = meetingSchema.safeParse(value);
  return result.success ? result.data : null;
}
