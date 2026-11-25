import { pgTable, serial, integer, text, timestamp } from "drizzle-orm/pg-core";

export const driftDecisions = pgTable("drift_decisions", {
  id: serial("id").primaryKey(),
  day: integer("day").notNull(),
  equipment: text("equipment").notNull(),
  decision: text("decision").notNull(),
  note: text("note").notNull().default(""),
  alertId: text("alert_id").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
