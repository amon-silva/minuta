export type Participant = {
  id: string;
  name: string;
  email?: string;
};

export type AgendaItem = {
  id: string;
  title: string;
  owner: string;
  minutes: number;
  note: string;
};

export type ActionItem = {
  id: string;
  description: string;
  owner: string;
  dueDate: string;
};

export type MeetingMeta = {
  subject: string;
  /** ISO yyyy-mm-dd */
  date: string;
  /** HH:mm */
  startTime: string;
  targetMinutes: number;
  location: string;
  link: string;
};

export type Meeting = {
  meta: MeetingMeta;
  participants: Participant[];
  agenda: AgendaItem[];
  actions: ActionItem[];
};
