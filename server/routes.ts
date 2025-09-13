import type { Express, Request, Response } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { 
  createLobby, 
  joinLobby, 
  getLobbies, 
  getLobby, 
  setGamePhase, 
  canStartRace,
  getPlayerLobby,
  isPlayerInLobby 
} from "./lobbies";
import { z } from "zod";
import { nanoid } from "nanoid";

// REST API Request Schemas
const createLobbyRequestSchema = z.object({
  name: z.string().min(1).max(50).trim(),
  maxPlayers: z.number().min(2).max(8).default(4),
  hostName: z.string().min(1).max(20).trim(),
  carType: z.string().min(1)
});

const joinLobbyRequestSchema = z.object({
  playerName: z.string().min(1).max(20).trim(),
  carType: z.string().min(1)
});

// joinByCodeRequestSchema removed - not used

const startRaceRequestSchema = z.object({
  hostId: z.string() // To verify the requester is the host
});

// Rate limiting for API requests
const apiRequestLimits = new Map<string, { count: number; resetTime: number }>();
const API_REQUEST_LIMIT = 10; // 10 requests per minute per IP
const API_REQUEST_WINDOW = 60 * 1000; // 1 minute

function checkRateLimit(ip: string): { allowed: boolean; error?: string } {
  const now = Date.now();
  const limit = apiRequestLimits.get(ip);
  
  if (limit) {
    if (now < limit.resetTime) {
      if (limit.count >= API_REQUEST_LIMIT) {
        return { allowed: false, error: "Rate limit exceeded. Please try again later." };
      }
      limit.count++;
    } else {
      // Reset the limit
      apiRequestLimits.set(ip, { count: 1, resetTime: now + API_REQUEST_WINDOW });
    }
  } else {
    apiRequestLimits.set(ip, { count: 1, resetTime: now + API_REQUEST_WINDOW });
  }
  
  return { allowed: true };
}

// Cleanup function to remove stale rate limiting entries
function cleanupApiRateLimits(): void {
  const now = Date.now();
  for (const [ip, limit] of Array.from(apiRequestLimits.entries())) {
    if (now >= limit.resetTime) {
      apiRequestLimits.delete(ip);
    }
  }
}

// Periodic cleanup - clean up every 5 minutes
setInterval(cleanupApiRateLimits, 5 * 60 * 1000);

// Note: REST API now creates stable player IDs that can be claimed by Socket.IO connections

export async function registerRoutes(app: Express): Promise<Server> {
  // POST /api/lobbies - Create a new lobby
  app.post("/api/lobbies", async (req: Request, res: Response) => {
    try {
      // Rate limiting
      const clientIp = req.ip || req.connection.remoteAddress || "unknown";
      const rateLimitCheck = checkRateLimit(clientIp);
      if (!rateLimitCheck.allowed) {
        return res.status(429).json({ 
          error: rateLimitCheck.error,
          code: "RATE_LIMIT_EXCEEDED"
        });
      }

      // Validate request body
      const validationResult = createLobbyRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Invalid request data",
          code: "VALIDATION_ERROR",
          details: validationResult.error.errors
        });
      }

      const { name, maxPlayers, hostName, carType } = validationResult.data;
      const tempSocketId = `rest_${nanoid(12)}`; // Temporary socket ID for REST-created players

      // Create lobby
      const result = createLobby(hostName, carType, name, maxPlayers, tempSocketId, clientIp);
      
      if (!result.success) {
        return res.status(400).json({
          error: result.error,
          code: "LOBBY_CREATION_FAILED"
        });
      }

      res.status(201).json({
        success: true,
        lobby: result.lobby,
        playerId: result.playerId,
        joinCode: result.lobby.id // Use lobby ID as join code for simplicity
      });
    } catch (error) {
      console.error("Error creating lobby:", error);
      res.status(500).json({
        error: "Internal server error",
        code: "INTERNAL_ERROR"
      });
    }
  });

  // GET /api/lobbies - List all available lobbies
  app.get("/api/lobbies", async (req: Request, res: Response) => {
    try {
      const lobbies = getLobbies();
      
      res.status(200).json({
        success: true,
        lobbies,
        count: lobbies.length
      });
    } catch (error) {
      console.error("Error getting lobbies:", error);
      res.status(500).json({
        error: "Internal server error",
        code: "INTERNAL_ERROR"
      });
    }
  });

  // GET /api/lobbies/:lobbyId - Get specific lobby details
  app.get("/api/lobbies/:lobbyId", async (req: Request, res: Response) => {
    try {
      const { lobbyId } = req.params;
      
      if (!lobbyId) {
        return res.status(400).json({
          error: "Lobby ID is required",
          code: "MISSING_LOBBY_ID"
        });
      }

      const lobby = getLobby(lobbyId);
      
      if (!lobby) {
        return res.status(404).json({
          error: "Lobby not found",
          code: "LOBBY_NOT_FOUND"
        });
      }

      res.status(200).json({
        success: true,
        lobby
      });
    } catch (error) {
      console.error("Error getting lobby:", error);
      res.status(500).json({
        error: "Internal server error",
        code: "INTERNAL_ERROR"
      });
    }
  });

  // POST /api/lobbies/:lobbyId/join - Join a lobby by ID
  app.post("/api/lobbies/:lobbyId/join", async (req: Request, res: Response) => {
    try {
      // Rate limiting
      const clientIp = req.ip || req.connection.remoteAddress || "unknown";
      const rateLimitCheck = checkRateLimit(clientIp);
      if (!rateLimitCheck.allowed) {
        return res.status(429).json({ 
          error: rateLimitCheck.error,
          code: "RATE_LIMIT_EXCEEDED"
        });
      }

      const { lobbyId } = req.params;
      
      if (!lobbyId) {
        return res.status(400).json({
          error: "Lobby ID is required",
          code: "MISSING_LOBBY_ID"
        });
      }

      // Validate request body
      const validationResult = joinLobbyRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Invalid request data",
          code: "VALIDATION_ERROR",
          details: validationResult.error.errors
        });
      }

      const { playerName, carType } = validationResult.data;
      const tempSocketId = `rest_${nanoid(12)}`; // Temporary socket ID for REST-created players

      // Join lobby
      const result = joinLobby(lobbyId, playerName, carType, tempSocketId);
      
      if (!result.success) {
        const statusCode = result.error === "Lobby not found" ? 404 : 400;
        return res.status(statusCode).json({
          error: result.error,
          code: result.error === "Lobby not found" ? "LOBBY_NOT_FOUND" : "JOIN_FAILED"
        });
      }

      res.status(200).json({
        success: true,
        lobby: result.lobby,
        playerId: result.playerId
      });
    } catch (error) {
      console.error("Error joining lobby:", error);
      res.status(500).json({
        error: "Internal server error",
        code: "INTERNAL_ERROR"
      });
    }
  });

  // Note: joinByCode endpoint removed - lobby ID can be used as join code

  // POST /api/lobbies/:lobbyId/start - Start a race (host only)
  app.post("/api/lobbies/:lobbyId/start", async (req: Request, res: Response) => {
    try {
      // Rate limiting
      const clientIp = req.ip || req.connection.remoteAddress || "unknown";
      const rateLimitCheck = checkRateLimit(clientIp);
      if (!rateLimitCheck.allowed) {
        return res.status(429).json({ 
          error: rateLimitCheck.error,
          code: "RATE_LIMIT_EXCEEDED"
        });
      }

      const { lobbyId } = req.params;
      
      if (!lobbyId) {
        return res.status(400).json({
          error: "Lobby ID is required",
          code: "MISSING_LOBBY_ID"
        });
      }

      // Validate request body
      const validationResult = startRaceRequestSchema.safeParse(req.body);
      if (!validationResult.success) {
        return res.status(400).json({
          error: "Invalid request data",
          code: "VALIDATION_ERROR",
          details: validationResult.error.errors
        });
      }

      const { hostId } = validationResult.data;

      // Get lobby
      const lobby = getLobby(lobbyId);
      if (!lobby) {
        return res.status(404).json({
          error: "Lobby not found",
          code: "LOBBY_NOT_FOUND"
        });
      }

      // Check if requester is the host
      if (lobby.hostId !== hostId) {
        return res.status(403).json({
          error: "Only the host can start the race",
          code: "UNAUTHORIZED"
        });
      }

      // Check if race can be started
      const canStart = canStartRace(lobbyId);
      if (!canStart.canStart) {
        return res.status(400).json({
          error: canStart.reason || "Cannot start race",
          code: "CANNOT_START_RACE"
        });
      }

      // Start the race
      const result = setGamePhase(lobbyId, "countdown");
      if (!result.success) {
        return res.status(400).json({
          error: result.error,
          code: "START_RACE_FAILED"
        });
      }

      res.status(200).json({
        success: true,
        message: "Race countdown started",
        lobby: result.lobby,
        startAt: Date.now() + 3000 // 3 second countdown
      });
    } catch (error) {
      console.error("Error starting race:", error);
      res.status(500).json({
        error: "Internal server error",
        code: "INTERNAL_ERROR"
      });
    }
  });

  // Health check endpoint
  app.get("/api/health", (req: Request, res: Response) => {
    res.status(200).json({
      status: "healthy",
      timestamp: new Date().toISOString(),
      version: "1.0.0"
    });
  });

  // use storage to perform CRUD operations on the storage interface
  // e.g. storage.insertUser(user) or storage.getUserByUsername(username)

  const httpServer = createServer(app);

  return httpServer;
}
