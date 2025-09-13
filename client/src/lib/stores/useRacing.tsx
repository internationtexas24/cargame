import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

// Cache reference to avoid dynamic imports in performance-critical paths
let multiplayerStoreCache: any = null;
const getMultiplayerStore = () => {
  if (!multiplayerStoreCache) {
    // Import once and cache the result
    multiplayerStoreCache = require('./useMultiplayer').useMultiplayer;
  }
  return multiplayerStoreCache;
};

// Import multiplayer store type (will be dynamically imported to avoid circular dependency)
type UseMultiplayerStore = {
  multiplayerMode: "disabled" | "joining" | "hosting";
  currentLobby: any;
  sendCarStateUpdate: (position: [number, number, number], rotation: [number, number, number], velocity: [number, number, number], currentLap: number, raceTime: number, hasPassedCheckpoint: boolean) => void;
  sendLapCompleted: (lapTime: number, currentLap: number, totalTime: number) => void;
  sendRaceFinished: (finalTime: number, bestLapTime: number) => void;
};

export type GamePhase = "menu" | "racing" | "paused" | "finished";

interface RacingState {
  gamePhase: GamePhase;
  selectedCar: string | null;
  currentLap: number;
  totalLaps: number;
  currentTime: number;
  bestLapTime: number;
  lastLapTime: number;
  speed: number;
  carPosition: [number, number, number] | null;
  carRotation: [number, number, number];
  carVelocity: [number, number, number];
  
  // Lap tracking
  lapStartTime: number;
  hasPassedCheckpoint: boolean;
  
  // Multiplayer integration
  isMultiplayer: boolean;
  
  // Actions
  selectCar: (carType: string) => void;
  startRace: () => void;
  pauseGame: () => void;
  resumeGame: () => void;
  resetRace: () => void;
  backToMenu: () => void;
  finishRace: () => void;
  
  // Car updates
  updateSpeed: (speed: number) => void;
  updatePosition: (position: [number, number, number]) => void;
  updateCarState: (position: [number, number, number], rotation: [number, number, number], velocity: [number, number, number]) => void;
  resetCarPosition: () => void;
  
  // Multiplayer integration
  setMultiplayerMode: (enabled: boolean) => void;
  
  // Lap management
  checkLapCompletion: (x: number, z: number) => void;
  nextLap: () => void;
}

export const useRacing = create<RacingState>()(
  subscribeWithSelector((set, get) => ({
    gamePhase: "menu",
    selectedCar: null,
    currentLap: 1,
    totalLaps: 3,
    currentTime: 0,
    bestLapTime: 0,
    lastLapTime: 0,
    speed: 0,
    carPosition: null,
    carRotation: [0, 0, 0],
    carVelocity: [0, 0, 0],
    lapStartTime: 0,
    hasPassedCheckpoint: false,
    isMultiplayer: false,

    selectCar: (carType) => {
      console.log("Selected car:", carType);
      set({ selectedCar: carType });
    },

    startRace: () => {
      console.log("Starting race");
      set({ 
        gamePhase: "racing",
        currentLap: 1,
        currentTime: 0,
        bestLapTime: 0,
        lastLapTime: 0,
        lapStartTime: Date.now(),
        hasPassedCheckpoint: false
      });
    },

    pauseGame: () => {
      console.log("Game paused");
      set({ gamePhase: "paused" });
    },

    resumeGame: () => {
      console.log("Game resumed");
      set({ gamePhase: "racing" });
    },

    resetRace: () => {
      console.log("Race reset");
      set({ 
        currentLap: 1,
        currentTime: 0,
        lastLapTime: 0,
        lapStartTime: Date.now(),
        hasPassedCheckpoint: false,
        gamePhase: "racing"
      });
    },

    backToMenu: () => {
      console.log("Back to menu");
      set({ 
        gamePhase: "menu",
        selectedCar: null,
        currentLap: 1,
        currentTime: 0,
        bestLapTime: 0,
        lastLapTime: 0
      });
    },

    finishRace: () => {
      console.log("Race finished");
      set({ gamePhase: "finished" });
    },

    updateSpeed: (speed) => {
      set({ speed });
    },

    updatePosition: (position) => {
      set({ carPosition: position });
    },

    updateCarState: (position, rotation, velocity) => {
      const state = get();
      set({ 
        carPosition: position,
        carRotation: rotation,
        carVelocity: velocity
      });
      
      // Send to multiplayer if in multiplayer mode
      if (state.isMultiplayer) {
        try {
          const useMultiplayer = getMultiplayerStore();
          const multiplayerState = useMultiplayer.getState();
          if (multiplayerState.multiplayerMode !== "disabled" && multiplayerState.currentLobby?.gamePhase === "racing") {
            multiplayerState.sendCarStateUpdate(
              position,
              rotation,
              velocity,
              state.currentLap,
              state.currentTime,
              state.hasPassedCheckpoint
            );
          }
        } catch (error) {
          console.error('Failed to send car state update:', error);
        }
      }
    },

    resetCarPosition: () => {
      console.log("Car position reset requested");
    },

    setMultiplayerMode: (enabled) => {
      console.log("Setting racing multiplayer mode:", enabled);
      set({ isMultiplayer: enabled });
    },

    checkLapCompletion: (x, z) => {
      const state = get();
      
      // Check if car passed through the middle area (checkpoint)
      if (Math.abs(x) < 5 && z > -10 && z < 10 && !state.hasPassedCheckpoint) {
        set({ hasPassedCheckpoint: true });
        console.log("Checkpoint passed");
      }
      
      // Check if car crossed start/finish line after passing checkpoint
      if (Math.abs(x) < 5 && z < -15 && z > -25 && state.hasPassedCheckpoint) {
        const currentTime = Date.now();
        const lapTime = currentTime - state.lapStartTime;
        
        console.log("Lap completed! Lap time:", lapTime / 1000, "seconds");
        
        // Update best lap time
        const newBestLap = state.bestLapTime === 0 ? lapTime : Math.min(state.bestLapTime, lapTime);
        
        // Send lap completion to multiplayer if enabled
        if (state.isMultiplayer) {
          try {
            const useMultiplayer = getMultiplayerStore();
            const multiplayerState = useMultiplayer.getState();
            if (multiplayerState.multiplayerMode !== "disabled" && multiplayerState.currentLobby) {
              const totalTime = currentTime - (multiplayerState.raceStartTime || 0);
              multiplayerState.sendLapCompleted(lapTime, state.currentLap, totalTime);
            }
          } catch (error) {
            console.error('Failed to send lap completed:', error);
          }
        }
        
        if (state.currentLap >= state.totalLaps) {
          // Race finished
          set({ 
            gamePhase: "finished",
            lastLapTime: lapTime,
            bestLapTime: newBestLap
          });
          
          // Send race finished to multiplayer if enabled
          if (state.isMultiplayer) {
            try {
              const useMultiplayer = getMultiplayerStore();
              const multiplayerState = useMultiplayer.getState();
              if (multiplayerState.multiplayerMode !== "disabled" && multiplayerState.raceStartTime) {
                const finalTime = currentTime - multiplayerState.raceStartTime;
                multiplayerState.sendRaceFinished(finalTime, newBestLap);
              }
            } catch (error) {
              console.error('Failed to send race finished:', error);
            }
          }
        } else {
          // Next lap
          set({ 
            currentLap: state.currentLap + 1,
            lastLapTime: lapTime,
            bestLapTime: newBestLap,
            lapStartTime: currentTime,
            hasPassedCheckpoint: false
          });
        }
      }
    },

    nextLap: () => {
      const state = get();
      if (state.currentLap < state.totalLaps) {
        set({ currentLap: state.currentLap + 1 });
      }
    }
  }))
);

// Update current time every 100ms
setInterval(() => {
  const state = useRacing.getState();
  if (state.gamePhase === "racing") {
    const currentTime = Date.now() - state.lapStartTime;
    useRacing.setState({ currentTime });
  }
}, 100);
