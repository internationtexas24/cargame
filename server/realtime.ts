import { Server as SocketIOServer } from "socket.io";
import { Server as HTTPServer } from "http";
import { 
  ClientEvents, 
  ServerEvents, 
  clientEventsSchema,
  ClientEventName,
  ClientEventData 
} from "../shared/schema";
import * as lobbyManager from "./lobbies";

// Rate limiting for different operations
const rateLimits = new Map<string, { lastAction: number; count: number; resetTime: number }>();

const RATE_LIMITS = {
  carUpdate: { maxPerSecond: 30, window: 1000 }, // 30 updates per second
  lobbyAction: { maxPerMinute: 10, window: 60000 }, // 10 lobby actions per minute
  general: { maxPerMinute: 100, window: 60000 }, // 100 general actions per minute
};

type RateLimitType = keyof typeof RATE_LIMITS;

function checkRateLimit(socketId: string, type: RateLimitType): boolean {
  const key = `${socketId}:${type}`;
  const now = Date.now();
  const limit = RATE_LIMITS[type];
  
  let bucket = rateLimits.get(key);
  if (!bucket) {
    bucket = { lastAction: now, count: 1, resetTime: now + limit.window };
    rateLimits.set(key, bucket);
    return true;
  }

  if (now >= bucket.resetTime) {
    // Reset the bucket
    bucket.count = 1;
    bucket.resetTime = now + limit.window;
    bucket.lastAction = now;
    return true;
  }

  const maxCount = type === 'carUpdate' 
    ? (limit as { maxPerSecond: number }).maxPerSecond 
    : (limit as { maxPerMinute: number }).maxPerMinute;

  if (bucket.count >= maxCount) {
    return false;
  }

  bucket.count++;
  bucket.lastAction = now;
  return true;
}

function cleanupRateLimits(): void {
  const now = Date.now();
  for (const [key, bucket] of Array.from(rateLimits.entries())) {
    if (now >= bucket.resetTime) {
      rateLimits.delete(key);
    }
  }
}

// Clean up rate limits every minute
setInterval(cleanupRateLimits, 60000);

export function setupSocketIO(server: HTTPServer): SocketIOServer {
  const io = new SocketIOServer(server, {
    cors: {
      origin: process.env.NODE_ENV === "development" 
        ? "*" // Permissive for development
        : [
            "https://your-domain.com", // Add production domains here
            "https://www.your-domain.com",
            ...(process.env.ALLOWED_ORIGIN ? [process.env.ALLOWED_ORIGIN] : []) // Allow env var override
          ],
      credentials: true,
      methods: ["GET", "POST"]
    },
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // Middleware for rate limiting
  io.use((socket, next) => {
    const ip = socket.request.socket.remoteAddress || 'unknown';
    
    if (!checkRateLimit(ip, 'general')) {
      return next(new Error('Rate limit exceeded'));
    }
    
    next();
  });

  io.on("connection", (socket) => {
    console.log(`Socket connected: ${socket.id}`);

    // Helper function to emit typed events
    function emitToSocket<T extends keyof ServerEvents>(
      event: T,
      data: ServerEvents[T]
    ) {
      socket.emit(event, data);
    }

    function emitToLobby<T extends keyof ServerEvents>(
      lobbyId: string,
      event: T,
      data: ServerEvents[T]
    ) {
      socket.to(lobbyId).emit(event, data);
    }

    function emitToLobbyIncludingSelf<T extends keyof ServerEvents>(
      lobbyId: string,
      event: T,
      data: ServerEvents[T]
    ) {
      io.to(lobbyId).emit(event, data);
    }

    // Helper function to validate and handle events
    function handleEvent<T extends ClientEventName>(
      eventName: T,
      data: any,
      handler: (validatedData: any) => void
    ) {
      try {
        const schema = clientEventsSchema.shape[eventName];
        const validatedData = schema.parse(data);
        handler(validatedData);
      } catch (error) {
        console.error(`Invalid data for ${eventName}:`, error);
        emitToSocket("error", {
          message: `Invalid data for ${eventName}`,
          code: "VALIDATION_ERROR"
        });
      }
    }

    // Create lobby
    socket.on("createLobby", (data) => {
      if (!checkRateLimit(socket.id, 'lobbyAction')) {
        emitToSocket("error", { message: "Rate limit exceeded", code: "RATE_LIMIT" });
        return;
      }

      handleEvent("createLobby", data, (validatedData) => {
        const ip = socket.request.socket.remoteAddress;
        const result = lobbyManager.createLobby(
          "Host", // Default name, will be updated when they set their player name
          "default", // Default car, will be updated
          validatedData.name,
          validatedData.maxPlayers,
          socket.id,
          ip
        );

        if (!result.success) {
          emitToSocket("error", { message: result.error, code: "LOBBY_CREATE_FAILED" });
          return;
        }

        // Join the socket to the lobby room
        socket.join(result.lobby.id);
        
        emitToSocket("lobbyCreated", {
          lobby: result.lobby,
          playerId: result.playerId
        });

        console.log(`Lobby ${result.lobby.id} created by ${socket.id}`);
      });
    });

    // Join lobby
    socket.on("joinLobby", (data) => {
      if (!checkRateLimit(socket.id, 'lobbyAction')) {
        emitToSocket("error", { message: "Rate limit exceeded", code: "RATE_LIMIT" });
        return;
      }

      handleEvent("joinLobby", data, (validatedData) => {
        const result = lobbyManager.joinLobby(
          validatedData.lobbyId,
          validatedData.playerName,
          validatedData.carType,
          socket.id
        );

        if (!result.success) {
          emitToSocket("error", { message: result.error, code: "LOBBY_JOIN_FAILED" });
          return;
        }

        // Join the socket to the lobby room
        socket.join(validatedData.lobbyId);

        // Notify the joining player
        emitToSocket("lobbyJoined", {
          lobby: result.lobby,
          playerId: result.playerId
        });

        // Notify other players in the lobby
        const newPlayer = result.lobby.players.find(p => p.id === result.playerId);
        if (newPlayer) {
          emitToLobby(validatedData.lobbyId, "playerJoined", {
            player: newPlayer,
            lobby: result.lobby
          });
        }

        console.log(`Player ${validatedData.playerName} joined lobby ${validatedData.lobbyId}`);
      });
    });

    // Claim player (for REST-created players)
    socket.on("claimPlayer", (data) => {
      if (!checkRateLimit(socket.id, 'lobbyAction')) {
        emitToSocket("error", { message: "Rate limit exceeded", code: "RATE_LIMIT" });
        return;
      }

      handleEvent("claimPlayer", data, (validatedData) => {
        const result = lobbyManager.claimPlayer(validatedData.playerId, socket.id);

        if (!result.success) {
          emitToSocket("error", { message: result.error, code: "CLAIM_FAILED" });
          return;
        }

        // Join the socket to the lobby room
        socket.join(result.lobby.id);

        // Notify the claiming player
        emitToSocket("playerClaimed", {
          playerId: result.player.id,
          lobby: result.lobby
        });

        // Notify other players in the lobby that the player is now active
        emitToLobby(result.lobby.id, "playerJoined", {
          player: result.player,
          lobby: result.lobby
        });

        console.log(`Player ${result.player.name} (${validatedData.playerId}) claimed by socket ${socket.id}`);
      });
    });

    // Leave lobby
    socket.on("leaveLobby", () => {
      // Get player info BEFORE removing from lobby
      const playerLobby = lobbyManager.getPlayerLobby(socket.id);
      const leavingPlayer = playerLobby?.players.find(p => p.socketId === socket.id);
      
      const result = lobbyManager.leaveLobby(socket.id);

      if (!result.success) {
        emitToSocket("error", { message: result.error, code: "LOBBY_LEAVE_FAILED" });
        return;
      }

      if (result.lobby && leavingPlayer) {
        // Leave the socket room
        socket.leave(result.lobby.id);

        // Notify remaining players - always use stable player ID
        emitToLobby(result.lobby.id, "playerLeft", {
          playerId: leavingPlayer.id, // Always use stable player ID
          lobby: result.lobby
        });

        // If there's a new host, notify everyone
        if (result.newHost) {
          emitToLobbyIncludingSelf(result.lobby.id, "hostChanged", {
            newHostId: result.newHost.id,
            newHostName: result.newHost.name,
            lobby: result.lobby
          });
        }

        console.log(`Player ${leavingPlayer.name} (${leavingPlayer.id}) left lobby ${result.lobby.id}`);
      }
    });

    // Set ready state
    socket.on("setReady", (data) => {
      handleEvent("setReady", data, (validatedData) => {
        const result = lobbyManager.updatePlayerState(socket.id, {
          isReady: validatedData.ready
        });

        if (!result.success) {
          emitToSocket("error", { message: result.error, code: "UPDATE_FAILED" });
          return;
        }

        // Notify all players in the lobby - always use stable player ID
        emitToLobbyIncludingSelf(result.lobby.id, "playerReady", {
          playerId: result.player.id, // Always use stable player ID from result
          ready: validatedData.ready,
          lobby: result.lobby
        });

        // Check if we can start the race whenever any player becomes ready
        if (validatedData.ready) {
          const player = result.lobby.players.find(p => p.socketId === socket.id);
          console.log(`Player ${player?.name} (host: ${player?.isHost}) set ready. Checking race start conditions...`);
          
          // Always check race start conditions when any player becomes ready
          const canStart = lobbyManager.canStartRace(result.lobby.id);
          console.log(`Can start race: ${canStart.canStart}, reason: ${canStart.reason || 'none'}`);
          
          if (canStart.canStart) {
            // Find the host to start the countdown
            const host = result.lobby.players.find(p => p.isHost);
            if (host) {
              console.log(`All players ready! Starting race countdown for lobby ${result.lobby.id}`);
              startRaceCountdown(result.lobby.id);
            } else {
              console.log(`No host found in lobby ${result.lobby.id}`);
            }
          } else {
            console.log(`Race start blocked: ${canStart.reason}`);
          }
        }
      });
    });

    // Update car state
    socket.on("updateCarState", (data) => {
      if (!checkRateLimit(socket.id, 'carUpdate')) {
        return; // Silently drop for car updates to avoid spam
      }

      handleEvent("updateCarState", data, (validatedData) => {
        // Server-side validation to prevent griefing
        const MAX_COORDINATE = 10000; // Maximum reasonable coordinate value
        const MAX_VELOCITY = 1000; // Maximum reasonable velocity 
        const MAX_ROTATION = Math.PI * 2; // Full rotation in radians
        
        // Helper function to validate and clamp numbers
        function validateNumber(value: number, max: number, name: string): number | null {
          if (!Number.isFinite(value)) {
            console.warn(`[VALIDATION] Player ${socket.id}: Invalid ${name} (${value}) - rejected`);
            return null;
          }
          if (Math.abs(value) > max) {
            console.warn(`[VALIDATION] Player ${socket.id}: ${name} (${value}) exceeds bounds (±${max}) - clamped`);
            return Math.sign(value) * max;
          }
          return value;
        }
        
        // Validate position
        const validatedPosition: [number, number, number] = [
          validateNumber(validatedData.position[0], MAX_COORDINATE, 'position.x'),
          validateNumber(validatedData.position[1], MAX_COORDINATE, 'position.y'),
          validateNumber(validatedData.position[2], MAX_COORDINATE, 'position.z')
        ].map(v => v ?? 0) as [number, number, number];
        
        // Validate rotation
        const validatedRotation: [number, number, number] = [
          validateNumber(validatedData.rotation[0], MAX_ROTATION * 10, 'rotation.x'),
          validateNumber(validatedData.rotation[1], MAX_ROTATION * 10, 'rotation.y'), 
          validateNumber(validatedData.rotation[2], MAX_ROTATION * 10, 'rotation.z')
        ].map(v => v ?? 0) as [number, number, number];
        
        // Validate velocity
        const validatedVelocity: [number, number, number] = [
          validateNumber(validatedData.velocity[0], MAX_VELOCITY, 'velocity.x'),
          validateNumber(validatedData.velocity[1], MAX_VELOCITY, 'velocity.y'),
          validateNumber(validatedData.velocity[2], MAX_VELOCITY, 'velocity.z')
        ].map(v => v ?? 0) as [number, number, number];
        
        // Validate other numeric fields
        const validatedLap = validateNumber(validatedData.currentLap, 1000, 'currentLap') ?? 1;
        const validatedRaceTime = validateNumber(validatedData.raceTime, 86400000, 'raceTime') ?? 0; // Max 24 hours
        
        // Check if any values were rejected (position, rotation, or velocity had nulls)
        const hasInvalidData = validatedData.position.some((v: number, i: number) => validateNumber(v, MAX_COORDINATE, `position[${i}]`) === null) ||
                              validatedData.rotation.some((v: number, i: number) => validateNumber(v, MAX_ROTATION * 10, `rotation[${i}]`) === null) ||
                              validatedData.velocity.some((v: number, i: number) => validateNumber(v, MAX_VELOCITY, `velocity[${i}]`) === null);
                              
        if (hasInvalidData) {
          console.warn(`[VALIDATION] Player ${socket.id}: Car state update rejected due to invalid data`);
          return; // Drop the entire update if any critical values are invalid
        }

        const result = lobbyManager.updatePlayerState(socket.id, {
          position: validatedPosition,
          rotation: validatedRotation,
          velocity: validatedVelocity,
          currentLap: validatedLap,
          raceTime: validatedRaceTime,
          hasPassedCheckpoint: validatedData.hasPassedCheckpoint
        });

        if (!result.success) {
          return; // Silently fail for car updates
        }

        // Broadcast validated data to other players in the lobby
        emitToLobby(result.lobby.id, "carStateUpdate", {
          playerId: result.player.id, // Use stable player ID, not socket ID
          position: validatedPosition,
          rotation: validatedRotation,
          velocity: validatedVelocity,
          currentLap: validatedLap,
          raceTime: validatedRaceTime,
          hasPassedCheckpoint: validatedData.hasPassedCheckpoint
        });
      });
    });

    // Lap completed
    socket.on("lapCompleted", (data) => {
      handleEvent("lapCompleted", data, (validatedData) => {
        const result = lobbyManager.updatePlayerState(socket.id, {
          currentLap: validatedData.currentLap,
          raceTime: validatedData.totalTime
        });

        if (!result.success) {
          emitToSocket("error", { message: result.error, code: "UPDATE_FAILED" });
          return;
        }

        // Notify all players in the lobby
        const player = result.lobby.players.find(p => p.socketId === socket.id);
        emitToLobbyIncludingSelf(result.lobby.id, "lapCompleted", {
          playerId: player?.id || socket.id, // Use stable player ID
          lapTime: validatedData.lapTime,
          currentLap: validatedData.currentLap,
          totalTime: validatedData.totalTime
        });

        console.log(`Player ${socket.id} completed lap ${validatedData.currentLap} in ${validatedData.lapTime}ms`);
      });
    });

    // Race finished
    socket.on("raceFinished", (data) => {
      handleEvent("raceFinished", data, (validatedData) => {
        const lobby = lobbyManager.getPlayerLobby(socket.id);
        if (!lobby) {
          emitToSocket("error", { message: "Player not in any lobby", code: "NOT_IN_LOBBY" });
          return;
        }

        // Notify all players in the lobby
        const player = lobby.players.find(p => p.socketId === socket.id);
        emitToLobbyIncludingSelf(lobby.id, "raceFinished", {
          playerId: player?.id || socket.id, // Use stable player ID
          finalTime: validatedData.finalTime,
          bestLapTime: validatedData.bestLapTime,
          lobby: lobby
        });

        console.log(`Player ${socket.id} finished race with time ${validatedData.finalTime}ms`);
      });
    });

    // Get lobby list
    socket.on("getLobbyList", () => {
      const lobbies = lobbyManager.getLobbies();
      emitToSocket("lobbyList", {
        lobbies: lobbies
      });
    });

    // Handle disconnection
    socket.on("disconnect", () => {
      console.log(`Socket disconnected: ${socket.id}`);
      
      // Disconnect socket but keep player in lobby for potential reconnection
      const result = lobbyManager.disconnectSocket(socket.id);
      
      if (result.success && result.lobby && result.player) {
        // Notify remaining players that this player disconnected
        emitToLobby(result.lobby.id, "playerLeft", {
          playerId: result.player.id, // Use stable player ID
          lobby: result.lobby
        });

        console.log(`Player ${result.player.name} (${result.player.id}) disconnected but remains in lobby for reconnection`);
      }

      // Clean up rate limiting for this socket
      for (const [key] of Array.from(rateLimits.entries())) {
        if (key.startsWith(socket.id + ':')) {
          rateLimits.delete(key);
        }
      }
    });

    // Function to start race countdown
    function startRaceCountdown(lobbyId: string) {
      const lobby = lobbyManager.getLobby(lobbyId);
      if (!lobby) return;

      // Set game phase to countdown
      lobbyManager.setGamePhase(lobbyId, "countdown");

      let countdown = 3;
      const countdownInterval = setInterval(() => {
        emitToLobbyIncludingSelf(lobbyId, "raceCountdown", { countdown });
        
        countdown--;
        
        if (countdown < 0) {
          clearInterval(countdownInterval);
          
          // Start the race
          const startResult = lobbyManager.setGamePhase(lobbyId, "racing");
          if (startResult.success) {
            const raceStartTime = Date.now();
            emitToLobbyIncludingSelf(lobbyId, "raceStarted", {
              lobby: startResult.lobby,
              startAt: raceStartTime
            });
            console.log(`Race started in lobby ${lobbyId} at ${raceStartTime}`);
          }
        }
      }, 1000);
    }
  });

  // Periodic stats logging
  setInterval(() => {
    const stats = lobbyManager.getStats();
    console.log(`Server stats: ${stats.totalLobbies} lobbies, ${stats.totalPlayers} players, ${io.engine.clientsCount} connections`);
  }, 30000); // Every 30 seconds

  return io;
}

export function getSocketIOStats(io: SocketIOServer) {
  const lobbyStats = lobbyManager.getStats();
  return {
    ...lobbyStats,
    connections: io.engine.clientsCount,
    rateLimitEntries: rateLimits.size,
  };
}