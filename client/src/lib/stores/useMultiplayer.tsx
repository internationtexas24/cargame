import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";
import { io, Socket } from "socket.io-client";
import { 
  Player, 
  Lobby, 
  ServerEvents, 
  ClientEvents,
  ServerEventName,
  ClientEventName,
  ServerEventData,
  ClientEventData 
} from "../../../../shared/schema";

// Connection states
export type ConnectionStatus = "disconnected" | "connecting" | "connected" | "reconnecting" | "error";

// Multiplayer modes
export type MultiplayerMode = "disabled" | "joining" | "hosting";

// Local player state that isn't part of the server Player schema
interface LocalPlayerState {
  name: string;
  carType: string;
}

interface MultiplayerState {
  // Connection Management
  socket: Socket | null;
  connectionStatus: ConnectionStatus;
  connectionError: string | null;
  multiplayerMode: MultiplayerMode;
  
  // Lobby State
  currentLobby: Lobby | null;
  availableLobbies: Array<{
    id: string;
    name: string;
    playerCount: number;
    maxPlayers: number;
    gamePhase: "waiting" | "countdown" | "racing" | "finished";
    hostName: string;
  }>;
  
  // Player State
  localPlayerId: string | null;
  localPlayer: LocalPlayerState;
  players: Record<string, Player>; // All players in current lobby
  
  // Real-time Game State
  remoteCarStates: Record<string, {
    position: [number, number, number];
    rotation: [number, number, number];
    velocity: [number, number, number];
    timestamp: number;
  }>;
  
  // Race State
  raceStartTime: number | null;
  raceCountdown: number | null;
  
  // Performance tracking
  lastCarStateUpdateSent: number;
  
  // Actions - Connection Management
  connect: () => void;
  disconnect: () => void;
  setMultiplayerMode: (mode: MultiplayerMode) => void;
  
  // Actions - Lobby Management
  createLobby: (name: string, maxPlayers?: number) => void;
  joinLobby: (lobbyId: string, playerName: string, carType: string) => void;
  leaveLobby: () => void;
  refreshLobbyList: () => void;
  claimPlayer: (playerId: string) => void;
  
  // Actions - Player State
  setReady: (ready: boolean) => void;
  updateLocalPlayer: (updates: Partial<LocalPlayerState>) => void;
  
  // Actions - Real-time Updates
  sendCarStateUpdate: (
    position: [number, number, number],
    rotation: [number, number, number],
    velocity: [number, number, number],
    currentLap: number,
    raceTime: number,
    hasPassedCheckpoint: boolean
  ) => void;
  sendLapCompleted: (lapTime: number, currentLap: number, totalTime: number) => void;
  sendRaceFinished: (finalTime: number, bestLapTime: number) => void;
  
  // Internal Actions
  _setConnectionStatus: (status: ConnectionStatus) => void;
  _setConnectionError: (error: string | null) => void;
  _setCurrentLobby: (lobby: Lobby | null) => void;
  _setLocalPlayerId: (playerId: string | null) => void;
  _updatePlayer: (player: Player) => void;
  _removePlayer: (playerId: string) => void;
  _updateRemoteCarState: (playerId: string, state: {
    position: [number, number, number];
    rotation: [number, number, number];
    velocity: [number, number, number];
  }) => void;
  _setAvailableLobbies: (lobbies: Array<{
    id: string;
    name: string;
    playerCount: number;
    maxPlayers: number;
    gamePhase: "waiting" | "countdown" | "racing" | "finished";
    hostName: string;
  }>) => void;
  _setRaceCountdown: (countdown: number | null) => void;
  _setRaceStartTime: (startTime: number | null) => void;
}

export const useMultiplayer = create<MultiplayerState>()(
  subscribeWithSelector((set, get) => ({
    // Initial state
    socket: null,
    connectionStatus: "disconnected",
    connectionError: null,
    multiplayerMode: "disabled",
    
    currentLobby: null,
    availableLobbies: [],
    
    localPlayerId: null,
    localPlayer: {
      name: "",
      carType: "sports"
    },
    players: {},
    
    remoteCarStates: {},
    
    raceStartTime: null,
    raceCountdown: null,
    lastCarStateUpdateSent: 0,
    
    // Connection Management Actions
    connect: () => {
      const state = get();
      if (state.socket?.connected) {
        console.log("Socket already connected");
        return;
      }
      
      console.log("Connecting to multiplayer server...");
      set({ connectionStatus: "connecting", connectionError: null });
      
      // Create socket connection
      const socket = io("/", {
        transports: ['websocket', 'polling'],
        timeout: 10000,
        reconnection: true,
        reconnectionDelay: 1000,
        reconnectionDelayMax: 5000,
        reconnectionAttempts: 5,
      });
      
      // Setup event listeners
      setupSocketEventListeners(socket, { set, get });
      
      set({ socket });
    },
    
    disconnect: () => {
      const state = get();
      console.log("Disconnecting from multiplayer server...");
      
      if (state.socket) {
        state.socket.disconnect();
      }
      
      set({
        socket: null,
        connectionStatus: "disconnected",
        connectionError: null,
        currentLobby: null,
        localPlayerId: null,
        players: {},
        remoteCarStates: {},
        raceStartTime: null,
        raceCountdown: null,
        multiplayerMode: "disabled"
      });
    },
    
    setMultiplayerMode: (mode: MultiplayerMode) => {
      console.log("Setting multiplayer mode:", mode);
      set({ multiplayerMode: mode });
      
      if (mode !== "disabled") {
        get().connect();
      } else {
        get().disconnect();
      }
    },
    
    // Lobby Management Actions
    createLobby: (name: string, maxPlayers: number = 4) => {
      const state = get();
      if (!state.socket?.connected) {
        console.error("Cannot create lobby: not connected");
        return;
      }
      
      console.log("Creating lobby:", name);
      state.socket.emit("createLobby", { name, maxPlayers });
    },
    
    joinLobby: (lobbyId: string, playerName: string, carType: string) => {
      const state = get();
      if (!state.socket?.connected) {
        console.error("Cannot join lobby: not connected");
        return;
      }
      
      console.log("Joining lobby:", lobbyId, "as", playerName);
      set({ localPlayer: { name: playerName, carType } });
      state.socket.emit("joinLobby", { lobbyId, playerName, carType });
    },
    
    leaveLobby: () => {
      const state = get();
      if (!state.socket?.connected || !state.currentLobby) {
        console.error("Cannot leave lobby: not connected or not in lobby");
        return;
      }
      
      console.log("Leaving lobby");
      state.socket.emit("leaveLobby", {});
    },
    
    refreshLobbyList: () => {
      const state = get();
      if (!state.socket?.connected) {
        console.error("Cannot refresh lobby list: not connected");
        return;
      }
      
      console.log("Refreshing lobby list");
      state.socket.emit("getLobbyList", {});
    },
    
    claimPlayer: (playerId: string) => {
      const state = get();
      if (!state.socket?.connected) {
        console.error("Cannot claim player: not connected");
        return;
      }
      
      console.log("Claiming player:", playerId);
      state.socket.emit("claimPlayer", { playerId });
    },
    
    // Player State Actions
    setReady: (ready: boolean) => {
      const state = get();
      if (!state.socket?.connected || !state.currentLobby) {
        console.error("Cannot set ready: not connected or not in lobby");
        return;
      }
      
      console.log("Setting ready:", ready);
      state.socket.emit("setReady", { ready });
    },
    
    updateLocalPlayer: (updates: Partial<LocalPlayerState>) => {
      set(state => ({
        localPlayer: { ...state.localPlayer, ...updates }
      }));
    },
    
    // Real-time Update Actions
    sendCarStateUpdate: (
      position: [number, number, number],
      rotation: [number, number, number],
      velocity: [number, number, number],
      currentLap: number,
      raceTime: number,
      hasPassedCheckpoint: boolean
    ) => {
      const state = get();
      if (!state.socket?.connected || !state.currentLobby || state.currentLobby.gamePhase !== "racing") {
        return;
      }
      
      // Rate limit to 15-20 Hz (50-67ms intervals)
      const now = Date.now();
      const timeSinceLastUpdate = now - state.lastCarStateUpdateSent;
      if (timeSinceLastUpdate < 50) { // 20 Hz maximum
        return;
      }
      
      // Update the timestamp and send the state
      set({ lastCarStateUpdateSent: now });
      state.socket.emit("updateCarState", {
        position,
        rotation,
        velocity,
        currentLap,
        raceTime,
        hasPassedCheckpoint
      });
    },
    
    sendLapCompleted: (lapTime: number, currentLap: number, totalTime: number) => {
      const state = get();
      if (!state.socket?.connected || !state.currentLobby) {
        console.error("Cannot send lap completed: not connected or not in lobby");
        return;
      }
      
      console.log("Sending lap completed:", { lapTime, currentLap, totalTime });
      state.socket.emit("lapCompleted", { lapTime, currentLap, totalTime });
    },
    
    sendRaceFinished: (finalTime: number, bestLapTime: number) => {
      const state = get();
      if (!state.socket?.connected || !state.currentLobby) {
        console.error("Cannot send race finished: not connected or not in lobby");
        return;
      }
      
      console.log("Sending race finished:", { finalTime, bestLapTime });
      state.socket.emit("raceFinished", { finalTime, bestLapTime });
    },
    
    // Internal Actions (called by socket event handlers)
    _setConnectionStatus: (status: ConnectionStatus) => {
      set({ connectionStatus: status });
    },
    
    _setConnectionError: (error: string | null) => {
      set({ connectionError: error });
    },
    
    _setCurrentLobby: (lobby: Lobby | null) => {
      set({ currentLobby: lobby });
      
      // Update players list from lobby
      if (lobby) {
        const playersMap: Record<string, Player> = {};
        lobby.players.forEach(player => {
          playersMap[player.id] = player;
        });
        set({ players: playersMap });
      } else {
        set({ players: {} });
      }
    },
    
    _setLocalPlayerId: (playerId: string | null) => {
      set({ localPlayerId: playerId });
    },
    
    _updatePlayer: (player: Player) => {
      set(state => ({
        players: { ...state.players, [player.id]: player }
      }));
    },
    
    _removePlayer: (playerId: string) => {
      set(state => {
        const newPlayers = { ...state.players };
        delete newPlayers[playerId];
        const newRemoteCarStates = { ...state.remoteCarStates };
        delete newRemoteCarStates[playerId];
        return { 
          players: newPlayers,
          remoteCarStates: newRemoteCarStates
        };
      });
    },
    
    _updateRemoteCarState: (playerId: string, state: {
      position: [number, number, number];
      rotation: [number, number, number];
      velocity: [number, number, number];
    }) => {
      set(current => ({
        remoteCarStates: {
          ...current.remoteCarStates,
          [playerId]: {
            ...state,
            timestamp: Date.now()
          }
        }
      }));
    },
    
    _setAvailableLobbies: (lobbies) => {
      set({ availableLobbies: lobbies });
    },
    
    _setRaceCountdown: (countdown: number | null) => {
      set({ raceCountdown: countdown });
    },
    
    _setRaceStartTime: (startTime: number | null) => {
      set({ raceStartTime: startTime });
    }
  }))
);

// Socket Event Listeners Setup
function setupSocketEventListeners(
  socket: Socket, 
  { set, get }: { set: any; get: () => MultiplayerState }
) {
  console.log("Setting up socket event listeners");
  
  // Connection Events
  socket.on("connect", () => {
    console.log("Connected to multiplayer server");
    get()._setConnectionStatus("connected");
    get()._setConnectionError(null);
  });
  
  socket.on("disconnect", (reason) => {
    console.log("Disconnected from server:", reason);
    get()._setConnectionStatus("disconnected");
    
    // Clear lobby and player state on disconnect
    set({
      currentLobby: null,
      localPlayerId: null,
      players: {},
      remoteCarStates: {},
      raceStartTime: null,
      raceCountdown: null
    });
  });
  
  socket.on("connect_error", (error) => {
    console.error("Connection error:", error);
    get()._setConnectionStatus("error");
    get()._setConnectionError(error.message);
  });
  
  socket.on("reconnect", () => {
    console.log("Reconnected to server");
    get()._setConnectionStatus("connected");
    get()._setConnectionError(null);
  });
  
  socket.on("reconnecting", () => {
    console.log("Attempting to reconnect...");
    get()._setConnectionStatus("reconnecting");
  });
  
  // Lobby Events
  socket.on("lobbyCreated", (data: ServerEventData<"lobbyCreated">) => {
    console.log("Lobby created:", data);
    get()._setCurrentLobby(data.lobby);
    get()._setLocalPlayerId(data.playerId);
  });
  
  socket.on("lobbyJoined", (data: ServerEventData<"lobbyJoined">) => {
    console.log("Joined lobby:", data);
    get()._setCurrentLobby(data.lobby);
    get()._setLocalPlayerId(data.playerId);
  });
  
  socket.on("playerJoined", (data: ServerEventData<"playerJoined">) => {
    console.log("Player joined:", data.player.name);
    get()._setCurrentLobby(data.lobby);
    get()._updatePlayer(data.player);
  });
  
  socket.on("playerLeft", (data: ServerEventData<"playerLeft">) => {
    console.log("Player left:", data.playerId);
    get()._setCurrentLobby(data.lobby);
    get()._removePlayer(data.playerId);
  });
  
  socket.on("hostChanged", (data: ServerEventData<"hostChanged">) => {
    console.log("Host changed to:", data.newHostName);
    get()._setCurrentLobby(data.lobby);
  });
  
  socket.on("playerReady", (data: ServerEventData<"playerReady">) => {
    console.log("Player ready state changed:", data.playerId, data.ready);
    get()._setCurrentLobby(data.lobby);
  });
  
  socket.on("lobbyList", (data: ServerEventData<"lobbyList">) => {
    console.log("Received lobby list:", data.lobbies.length, "lobbies");
    get()._setAvailableLobbies(data.lobbies);
  });
  
  socket.on("playerClaimed", (data: ServerEventData<"playerClaimed">) => {
    console.log("Player claimed successfully:", data.playerId);
    get()._setCurrentLobby(data.lobby);
    get()._setLocalPlayerId(data.playerId);
  });
  
  // Race Events
  socket.on("raceCountdown", (data: ServerEventData<"raceCountdown">) => {
    console.log("Race countdown:", data.countdown);
    get()._setRaceCountdown(data.countdown);
  });
  
  socket.on("raceStarted", (data: ServerEventData<"raceStarted">) => {
    console.log("Race started at:", data.startAt);
    get()._setCurrentLobby(data.lobby);
    get()._setRaceStartTime(data.startAt);
    get()._setRaceCountdown(null);
  });
  
  socket.on("lapCompleted", (data: ServerEventData<"lapCompleted">) => {
    console.log("Player completed lap:", data.playerId, "Time:", data.lapTime);
    // The lobby state is updated through other events, this is just for logging
  });
  
  socket.on("raceFinished", (data: ServerEventData<"raceFinished">) => {
    console.log("Player finished race:", data.playerId, "Time:", data.finalTime);
    get()._setCurrentLobby(data.lobby);
  });
  
  // Real-time Car Updates
  socket.on("carStateUpdate", (data: ServerEventData<"carStateUpdate">) => {
    // Only update if it's not our own car
    const localPlayerId = get().localPlayerId;
    if (data.playerId !== localPlayerId) {
      get()._updateRemoteCarState(data.playerId, {
        position: data.position,
        rotation: data.rotation,
        velocity: data.velocity
      });
    }
  });
  
  // Error Events
  socket.on("error", (data: ServerEventData<"error">) => {
    console.error("Server error:", data.message);
    get()._setConnectionError(data.message);
  });
}

// Convenience hooks for accessing specific parts of multiplayer state
export const useMultiplayerConnection = () => {
  return useMultiplayer(state => ({
    connectionStatus: state.connectionStatus,
    connectionError: state.connectionError,
    isConnected: state.connectionStatus === "connected",
    connect: state.connect,
    disconnect: state.disconnect
  }));
};

export const useCurrentLobby = () => {
  return useMultiplayer(state => ({
    lobby: state.currentLobby,
    players: state.players,
    localPlayerId: state.localPlayerId,
    isHost: state.currentLobby && state.localPlayerId 
      ? state.currentLobby.hostId === state.localPlayerId 
      : false
  }));
};

export const useRemoteCarStates = () => {
  return useMultiplayer(state => state.remoteCarStates);
};

export const useRaceState = () => {
  return useMultiplayer(state => ({
    gamePhase: state.currentLobby?.gamePhase || "waiting",
    raceStartTime: state.raceStartTime,
    raceCountdown: state.raceCountdown,
    totalLaps: state.currentLobby?.raceSettings.totalLaps || 3
  }));
};