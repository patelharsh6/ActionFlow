import { createContext, useContext } from "react";
import type { Me, Member, Task, MeetingSummary, Stats } from "../types";
export type Data = Me & {
  members: Member[];
  tasks: Task[];
  meetings: MeetingSummary[];
  stats: Stats;
  edit: (task?: Task) => void;
};
export const Context = createContext<Data | null>(null);
export const useWorkspace = () => useContext(Context)!;
