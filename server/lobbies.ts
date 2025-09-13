import { Lobby, Player } from "../shared/schema";
import { nanoid } from "nanoid";

// Helper functions for player management
function findPlayerBySocketId(lobby: Lobby, socketId: string): Player | undefined {
  return lobby.players.find(p => p.socketId === socketId);
}

function findPlayerById(lobby: Lobby, playerId: string): Player | undefined {
  return lobby.players.find(p => p.id === playerId);
}

function findLobbyBySocketId(socketId: string): { lobby: Lobby; player: Player } | undefined {
  for (const lobby of Array.from(lobbies.values())) {
    const player = findPlayerBySocketId(lobby, socketId);
    if (player) {
      return { lobby, player };
    }
  }
  return undefined;
}

function findLobbyByPlayerId(playerId: string): { lobby: Lobby; player: Player } | undefined {
  for (const lobby of Array.from(lobbies.values())) {
    const player = findPlayerById(lobby, playerId);
    if (player) {
      return { lobby, player };
    }
  }
  return undefined;
}

// In-memory store for lobbies
const lobbies = new Map<string, Lobby>();

// Rate limiting for lobby creation
const lobbyCreationLimits = new Map<string, { count: number; resetTime: number }>();
const LOBBY_CREATION_LIMIT = 3; // 3 lobbies per 5 minutes per IP
const LOBBY_CREATION_WINDOW = 5 * 60 * 1000; // 5 minutes

export function createLobby(
  hostName: string, 
  carType: string, 
  lobbyName: string, 
  maxPlayers: number = 4,
  hostSocketId: string,
  hostIp?: string
): { success: true; lobby: Lobby; playerId: string } | { success: false; error: string } {
  // Rate limiting check
  if (hostIp) {
    const now = Date.now();
    const limit = lobbyCreationLimits.get(hostIp);
    
    if (limit) {
      if (now < limit.resetTime) {
        if (limit.count >= LOBBY_CREATION_LIMIT) {
          return { success: false, error: "Too many lobbies created. Please wait before creating another." };
        }
        limit.count++;
      } else {
        // Reset the limit
        lobbyCreationLimits.set(hostIp, { count: 1, resetTime: now + LOBBY_CREATION_WINDOW });
      }
    } else {
      lobbyCreationLimits.set(hostIp, { count: 1, resetTime: now + LOBBY_CREATION_WINDOW });
    }
  }

  const lobbyId = nanoid(8);
  const playerId = nanoid(12); // Generate stable player ID

  const hostPlayer: Player = {
    id: playerId,
    socketId: hostSocketId, // Set socket ID for immediate connection
    name: hostName,
    carType,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    velocity: [0, 0, 0],
    isHost: true,
    isReady: false,
    currentLap: 1,
    raceTime: 0,
    bestLapTime: 0,
    lastLapTime: 0,
    hasPassedCheckpoint: false,
  };

  const lobby: Lobby = {
    id: lobbyId,
    name: lobbyName,
    hostId: playerId,
    players: [hostPlayer],
    maxPlayers,
    gamePhase: "waiting",
    countdownTime: 0,
    raceSettings: {
      totalLaps: 3,
      trackId: "default",
    },
    createdAt: Date.now(),
  };

  lobbies.set(lobbyId, lobby);
  console.log(`Lobby created: ${lobbyId} by ${hostName}`);

  return { success: true, lobby, playerId };
}

export function joinLobby(
  lobbyId: string, 
  playerName: string, 
  carType: string, 
  socketId: string
): { success: true; lobby: Lobby; playerId: string } | { success: false; error: string } {
  const lobby = lobbies.get(lobbyId);
  
  if (!lobby) {
    return { success: false, error: "Lobby not found" };
  }

  if (lobby.players.length >= lobby.maxPlayers) {
    return { success: false, error: "Lobby is full" };
  }

  if (lobby.gamePhase !== "waiting") {
    return { success: false, error: "Game is already in progress" };
  }

  // Check if player is already in lobby by socketId
  const existingPlayer = findPlayerBySocketId(lobby, socketId);
  if (existingPlayer) {
    return { success: false, error: "You are already in this lobby" };
  }

  const playerId = nanoid(12); // Generate stable player ID
  const newPlayer: Player = {
    id: playerId,
    socketId: socketId, // Set socket ID for immediate connection
    name: playerName,
    carType,
    position: [0, 0, 0],
    rotation: [0, 0, 0],
    velocity: [0, 0, 0],
    isHost: false,
    isReady: false,
    currentLap: 1,
    raceTime: 0,
    bestLapTime: 0,
    lastLapTime: 0,
    hasPassedCheckpoint: false,
  };

  lobby.players.push(newPlayer);
  console.log(`Player ${playerName} joined lobby ${lobbyId}`);

  return { success: true, lobby, playerId };
}

// Claim an existing player (for REST-created players)
export function claimPlayer(
  playerId: string,
  socketId: string
): { success: true; lobby: Lobby; player: Player } | { success: false; error: string } {
  const result = findLobbyByPlayerId(playerId);
  
  if (!result) {
    return { success: false, error: "Player not found" };
  }

  const { lobby, player } = result;

  // Check if player is already claimed by another socket (but allow claiming temp socketIds)
  if (player.socketId && !player.socketId.startsWith("rest_") && player.socketId !== socketId) {
    return { success: false, error: "Player is already claimed by another connection" };
  }

  // Claim the player
  player.socketId = socketId;
  console.log(`Player ${player.name} (${playerId}) claimed by socket ${socketId}`);

  return { success: true, lobby, player };
}

// Disconnect a socket (removes socketId but keeps player in lobby)
export function disconnectSocket(
  socketId: string
): { success: true; lobby?: Lobby; player?: Player } | { success: false; error: string } {
  const result = findLobbyBySocketId(socketId);
  
  if (!result) {
    return { success: false, error: "Player not found" };
  }

  const { lobby, player } = result;
  
  // Remove socket connection but keep player in lobby
  player.socketId = undefined;
  console.log(`Socket ${socketId} disconnected from player ${player.name} (${player.id})`);

  return { success: true, lobby, player };
}

export function leaveLobby(
  socketId: string
): { success: true; lobby?: Lobby; wasHost: boolean; newHost?: Player } | { success: false; error: string } {
  // Find which lobby the player is in
  let targetLobby: Lobby | undefined;
  let playerIndex = -1;

  for (const lobby of Array.from(lobbies.values())) {
    const index = lobby.players.findIndex((p: Player) => p.socketId === socketId);
    if (index !== -1) {
      targetLobby = lobby;
      playerIndex = index;
      break;
    }
  }

  if (!targetLobby || playerIndex === -1) {
    return { success: false, error: "Player not found in any lobby" };
  }

  const leavingPlayer = targetLobby.players[playerIndex];
  const wasHost = leavingPlayer.isHost;

  // Remove player from lobby
  targetLobby.players.splice(playerIndex, 1);
  console.log(`Player ${leavingPlayer.name} left lobby ${targetLobby.id}`);

  // If lobby is empty, delete it
  if (targetLobby.players.length === 0) {
    lobbies.delete(targetLobby.id);
    console.log(`Lobby ${targetLobby.id} deleted (empty)`);
    return { success: true, wasHost, lobby: undefined };
  }

  // If the host left, assign a new host
  let newHost: Player | undefined;
  if (wasHost) {
    newHost = targetLobby.players[0];
    newHost.isHost = true;
    targetLobby.hostId = newHost.id;
    console.log(`New host assigned: ${newHost.name} in lobby ${targetLobby.id}`);
  }

  return { success: true, lobby: targetLobby, wasHost, newHost };
}

export function getLobby(lobbyId: string): Lobby | undefined {
  return lobbies.get(lobbyId);
}

export function getLobbies(): Array<{ 
  id: string; 
  name: string; 
  playerCount: number; 
  maxPlayers: number; 
  gamePhase: Lobby['gamePhase'];
  hostName: string;
}> {
  const lobbyList: Array<{
    id: string;
    name: string;
    playerCount: number;
    maxPlayers: number;
    gamePhase: Lobby['gamePhase'];
    hostName: string;
  }> = [];

  for (const lobby of Array.from(lobbies.values())) {
    const host = lobby.players.find((p: Player) => p.isHost);
    lobbyList.push({
      id: lobby.id,
      name: lobby.name,
      playerCount: lobby.players.length,
      maxPlayers: lobby.maxPlayers,
      gamePhase: lobby.gamePhase,
      hostName: host?.name || "Unknown",
    });
  }

  return lobbyList.sort((a, b) => a.name.localeCompare(b.name));
}

export function updatePlayerState(
  socketId: string, 
  updates: Partial<Pick<Player, 'position' | 'rotation' | 'velocity' | 'currentLap' | 'raceTime' | 'hasPassedCheckpoint' | 'isReady'>>
): { success: true; lobby: Lobby; player: Player } | { success: false; error: string } {
  // Find which lobby the player is in using helper function
  const result = findLobbyBySocketId(socketId);
  
  if (!result) {
    return { success: false, error: "Player not found in any lobby" };
  }

  const { lobby: targetLobby, player } = result;

  // Update player state
  Object.assign(player, updates);

  return { success: true, lobby: targetLobby, player };
}

export function setGamePhase(
  lobbyId: string, 
  phase: Lobby['gamePhase']
): { success: true; lobby: Lobby } | { success: false; error: string } {
  const lobby = lobbies.get(lobbyId);
  
  if (!lobby) {
    return { success: false, error: "Lobby not found" };
  }

  lobby.gamePhase = phase;
  
  // Reset player race stats when starting a new race
  if (phase === "racing") {
    lobby.players.forEach(player => {
      player.currentLap = 1;
      player.raceTime = 0;
      player.bestLapTime = 0;
      player.lastLapTime = 0;
      player.hasPassedCheckpoint = false;
    });
  }

  return { success: true, lobby };
}

export function getPlayerLobby(socketId: string): Lobby | undefined {
  const result = findLobbyBySocketId(socketId);
  return result?.lobby;
}

export function isPlayerInLobby(socketId: string, lobbyId: string): boolean {
  const lobby = lobbies.get(lobbyId);
  return lobby ? findPlayerBySocketId(lobby, socketId) !== undefined : false;
}

export function canStartRace(lobbyId: string): { canStart: boolean; reason?: string } {
  const lobby = lobbies.get(lobbyId);
  
  if (!lobby) {
    return { canStart: false, reason: "Lobby not found" };
  }

  if (lobby.gamePhase !== "waiting") {
    return { canStart: false, reason: "Game is not in waiting phase" };
  }

  if (lobby.players.length < 2) {
    return { canStart: false, reason: "Need at least 2 players to start" };
  }

  const allReady = lobby.players.every((p: Player) => p.isReady);
  if (!allReady) {
    return { canStart: false, reason: "Not all players are ready" };
  }

  return { canStart: true };
}

// Cleanup function to remove stale rate limiting entries
export function cleanupRateLimits(): void {
  const now = Date.now();
  for (const [ip, limit] of Array.from(lobbyCreationLimits.entries())) {
    if (now >= limit.resetTime) {
      lobbyCreationLimits.delete(ip);
    }
  }
}

// Periodic cleanup - called from main server
setInterval(cleanupRateLimits, 60000); // Clean up every minute

export function getStats(): {
  totalLobbies: number;
  totalPlayers: number;
  lobbiesByPhase: Record<Lobby['gamePhase'], number>;
} {
  const stats = {
    totalLobbies: lobbies.size,
    totalPlayers: 0,
    lobbiesByPhase: {
      waiting: 0,
      countdown: 0,
      racing: 0,
      finished: 0,
    } as Record<Lobby['gamePhase'], number>,
  };

  for (const lobby of Array.from(lobbies.values())) {
    stats.totalPlayers += lobby.players.length;
    (stats.lobbiesByPhase as any)[lobby.gamePhase]++;
  }

  return stats;
}