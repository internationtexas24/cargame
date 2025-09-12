import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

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
  
  // Lap tracking
  lapStartTime: number;
  hasPassedCheckpoint: boolean;
  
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
  resetCarPosition: () => void;
  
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
    lapStartTime: 0,
    hasPassedCheckpoint: false,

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

    resetCarPosition: () => {
      console.log("Car position reset requested");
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
        
        if (state.currentLap >= state.totalLaps) {
          // Race finished
          set({ 
            gamePhase: "finished",
            lastLapTime: lapTime,
            bestLapTime: newBestLap
          });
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
