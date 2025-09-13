import { pgTable, text, serial, integer, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  username: text("username").notNull().unique(),
  password: text("password").notNull(),
});

export const insertUserSchema = createInsertSchema(users).pick({
  username: true,
  password: true,
});

export type InsertUser = z.infer<typeof insertUserSchema>;
export type User = typeof users.$inferSelect;

// Multiplayer Racing Types
export const playerSchema = z.object({
  id: z.string(), // stable player id (may be generated or socket id)
  socketId: z.string().optional(), // current socket id (set when claimed/connected)
  userId: z.number().optional(), // database user id if logged in
  name: z.string(),
  carType: z.string(),
  position: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  rotation: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  velocity: z.tuple([z.number(), z.number(), z.number()]).default([0, 0, 0]),
  isHost: z.boolean().default(false),
  isReady: z.boolean().default(false),
  currentLap: z.number().default(1),
  raceTime: z.number().default(0),
  bestLapTime: z.number().default(0),
  lastLapTime: z.number().default(0),
  hasPassedCheckpoint: z.boolean().default(false),
});

export const lobbySchema = z.object({
  id: z.string(),
  name: z.string(),
  hostId: z.string(),
  players: z.array(playerSchema).default([]),
  maxPlayers: z.number().default(4),
  gamePhase: z.enum(["waiting", "countdown", "racing", "finished"]).default("waiting"),
  countdownTime: z.number().default(0),
  raceSettings: z.object({
    totalLaps: z.number().default(3),
    trackId: z.string().default("default"),
  }).default({}),
  createdAt: z.number().default(() => Date.now()),
});

// Client to Server Events
export const clientEventsSchema = z.object({
  createLobby: z.object({
    name: z.string().min(1).max(50),
    maxPlayers: z.number().min(2).max(8).default(4),
  }),
  joinLobby: z.object({
    lobbyId: z.string(),
    playerName: z.string().min(1).max(20),
    carType: z.string(),
  }),
  leaveLobby: z.object({}),
  setReady: z.object({
    ready: z.boolean(),
  }),
  updateCarState: z.object({
    position: z.tuple([z.number(), z.number(), z.number()]),
    rotation: z.tuple([z.number(), z.number(), z.number()]),
    velocity: z.tuple([z.number(), z.number(), z.number()]),
    currentLap: z.number(),
    raceTime: z.number(),
    hasPassedCheckpoint: z.boolean(),
  }),
  lapCompleted: z.object({
    lapTime: z.number(),
    currentLap: z.number(),
    totalTime: z.number(),
  }),
  raceFinished: z.object({
    finalTime: z.number(),
    bestLapTime: z.number(),
  }),
  getLobbyList: z.object({}),
  claimPlayer: z.object({
    playerId: z.string(),
  }),
});

// Server to Client Events  
export const serverEventsSchema = z.object({
  lobbyCreated: z.object({
    lobby: lobbySchema,
    playerId: z.string(),
  }),
  lobbyJoined: z.object({
    lobby: lobbySchema,
    playerId: z.string(),
  }),
  playerJoined: z.object({
    player: playerSchema,
    lobby: lobbySchema,
  }),
  playerLeft: z.object({
    playerId: z.string(),
    lobby: lobbySchema,
  }),
  hostChanged: z.object({
    newHostId: z.string(),
    newHostName: z.string(),
    lobby: lobbySchema,
  }),
  playerReady: z.object({
    playerId: z.string(),
    ready: z.boolean(),
    lobby: lobbySchema,
  }),
  carStateUpdate: z.object({
    playerId: z.string(),
    position: z.tuple([z.number(), z.number(), z.number()]),
    rotation: z.tuple([z.number(), z.number(), z.number()]),
    velocity: z.tuple([z.number(), z.number(), z.number()]),
    currentLap: z.number(),
    raceTime: z.number(),
    hasPassedCheckpoint: z.boolean(),
  }),
  raceCountdown: z.object({
    countdown: z.number(),
  }),
  raceStarted: z.object({
    lobby: lobbySchema,
    startAt: z.number(), // Server-authoritative start timestamp (epoch ms)
  }),
  lapCompleted: z.object({
    playerId: z.string(),
    lapTime: z.number(),
    currentLap: z.number(),
    totalTime: z.number(),
  }),
  raceFinished: z.object({
    playerId: z.string(),
    finalTime: z.number(),
    bestLapTime: z.number(),
    lobby: lobbySchema,
  }),
  lobbyList: z.object({
    lobbies: z.array(z.object({
      id: z.string(),
      name: z.string(),
      playerCount: z.number(),
      maxPlayers: z.number(),
      gamePhase: z.enum(["waiting", "countdown", "racing", "finished"]),
      hostName: z.string(),
    })),
  }),
  error: z.object({
    message: z.string(),
    code: z.string().optional(),
  }),
  playerClaimed: z.object({
    playerId: z.string(),
    lobby: lobbySchema,
  }),
});

export type Player = z.infer<typeof playerSchema>;
export type Lobby = z.infer<typeof lobbySchema>;
export type ClientEvents = z.infer<typeof clientEventsSchema>;
export type ServerEvents = z.infer<typeof serverEventsSchema>;

// Event type helpers
export type ClientEventName = keyof ClientEvents;
export type ServerEventName = keyof ServerEvents;
export type ClientEventData<T extends ClientEventName> = ClientEvents[T];
export type ServerEventData<T extends ServerEventName> = ServerEvents[T];
