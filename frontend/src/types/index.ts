export const statuses = {
  TODO: "To Do",
  IN_PROGRESS: "In Progress",
  COMPLETED: "Completed",
};
export type Status = keyof typeof statuses;
export const priorities = { HIGH: "High", MEDIUM: "Medium", LOW: "Low" };
export type Priority = keyof typeof priorities;
export type Member = {
  name: string;
  email: string;
  id: string;
  role?: string;
  expiresAt?: string;
};
export type Me = {
  user: Member;
  workspace: { _id: string; name: string; invitationCode?: string } | null;
  admin: boolean;
};
export type Fields = {
  title: string;
  description: string;
  priority: Priority;
  status: Status;
  dueDate: string | null;
  assignedTo: string | null;
  sourceText: string;
  extractedOwnerName: string | null;
};
export type Task = Fields & {
  _id: string;
  meetingId?: string;
  comments: { text: string; name: string; createdAt: string }[];
};
export type Notes = {
  title: string;
  meetingDate: string;
  originalNotes: string;
};
export type Report = { summary: string; keyDecisions: string[] };
export type Result = Report & {
  fallback: boolean;
  tasks: (Omit<Fields, "status" | "extractedOwnerName"> & {
    ownerName: string | null;
    ambiguous: boolean;
  })[];
};
export type Meeting = Notes & Report & { _id: string; createdBy: string };
export type MeetingSummary = Pick<
  Meeting,
  "_id" | "title" | "meetingDate" | "createdBy"
>;
export type Stats = {
  total: number;
  active: number;
  completed: number;
  overdue: number;
};
