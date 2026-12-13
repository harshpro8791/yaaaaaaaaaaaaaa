import {
  boolean,
  date,
  integer,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

// ── Accounts: every user gets their own ID-pass ─────────────────────────
export const users = pgTable(
  "users",
  {
    id: serial("id").primaryKey(),
    username: text("username").notNull(),
    passHash: text("pass_hash").notNull(),
    plan: text("plan").notNull().default("trial"), // trial | hunter | monarch
    isAdmin: boolean("is_admin").notNull().default(false),
    disabled: boolean("disabled").notNull().default(false),
    activatedAt: timestamp("activated_at", { withTimezone: true }),
    expiresAt: timestamp("expires_at", { withTimezone: true }),
    lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("users_username_unique").on(table.username)],
);

export const sessions = pgTable(
  "sessions",
  {
    id: serial("id").primaryKey(),
    tokenHash: text("token_hash").notNull(),
    userId: integer("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("sessions_token_unique").on(table.tokenHash)],
);

export const habits = pgTable("habits", {
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  emoji: text("emoji").notNull().default("✨"),
  color: text("color").notNull().default("lime"),
  attr: text("attr").notNull().default("core"),
  goal: integer("goal").notNull().default(1),
  sortOrder: integer("sort_order").notNull().default(0),
  archived: boolean("archived").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const habitLogs = pgTable(
  "habit_logs",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    habitId: integer("habit_id")
      .notNull()
      .references(() => habits.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    count: integer("count").notNull().default(1),
  },
  (table) => [uniqueIndex("habit_logs_habit_day_unique").on(table.habitId, table.day)],
);

export const appMeta = pgTable("app_meta", {
  key: text("key").primaryKey(),
  value: text("value").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const focusSessions = pgTable("focus_sessions", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  mode: text("mode").notNull().default("pomodoro"),
  seconds: integer("seconds").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const notes = pgTable("notes", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
  title: text("title").notNull().default("Untitled page"),
  body: text("body").notNull().default(""),
  image: text("image"),
  thumb: text("thumb"),
  pinned: boolean("pinned").notNull().default(false),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const prefs = pgTable("prefs", {
  id: integer("id").primaryKey(), // = users.id
  mode: text("mode").notNull().default("dark"),
  accent: text("accent").notNull().default("blue"),
  username: text("username").notNull().default("hunter"),
  lockEnabled: boolean("lock_enabled").notNull().default(false),
  lockUser: text("lock_user"),
  lockPass: text("lock_pass"),
  lockPlan: text("lock_plan"),
  lockExpires: timestamp("lock_expires", { withTimezone: true }),
  notifyEnabled: boolean("notify_enabled").notNull().default(false),
  hapticsEnabled: boolean("haptics_enabled").notNull().default(true),
  tz: text("tz").notNull().default("UTC"),
  alarmEnabled: boolean("alarm_enabled").notNull().default(false),
  alarmTime: text("alarm_time").notNull().default("06:30"),
  alarmRepeat: text("alarm_repeat").notNull().default("daily"),
  alarmMission: text("alarm_mission").notNull().default("mix"),
  alarmLevel: text("alarm_level").notNull().default("hard"),
  alarmLastFired: text("alarm_last_fired"),
});

export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("push_subscriptions_endpoint_unique").on(table.endpoint)],
);

export const penalties = pgTable(
  "penalties",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    habitId: integer("habit_id").references(() => habits.id, { onDelete: "cascade" }),
    habitName: text("habit_name").notNull(),
    task: text("task").notNull(),
    done: boolean("done").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("penalties_day_habit_unique").on(table.day, table.habitId)],
);

export const measurements = pgTable(
  "measurements",
  {
    id: serial("id").primaryKey(),
    userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    kind: text("kind").notNull(),
    value: real("value").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [uniqueIndex("measurements_user_day_kind_unique").on(table.userId, table.day, table.kind)],
);
