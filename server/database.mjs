import { DatabaseSync } from "node:sqlite";
import { plannerDatabase } from "./planner.mjs";
export { collections, InputError } from "./planner.mjs";

export function openPlanner(file, clock = Date.now) {
  return plannerDatabase(new DatabaseSync(file), clock);
}
