import { createContext, useContext } from "react";
import type { Me, Member, Task, Meeting, Stats } from "../types";
export type Data = Me & {
  members: Member[];
  tasks: Task[];
  meetings: Meeting[];
  stats: Stats;
  edit: (task?: Task) => void;
};
export const Context = createContext<Data | null>(null);
export const useWorkspace = () => useContext(Context)!;
