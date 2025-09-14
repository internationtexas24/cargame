import { useEffect, useRef } from "react";
import { Physics } from "@react-three/cannon";
import RaceTrack from "./RaceTrack";
import Car from "./Car";
import RemoteCar from "./RemoteCar";
import CameraController from "./CameraController";
import { useRacing } from "../lib/stores/useRacing";
import { useAudio } from "../lib/stores/useAudio";
import { useMultiplayer } from "../lib/stores/useMultiplayer";

export default function Game() {
  const { selectedCar, resetCarPosition, gamePhase, selectCar } = useRacing();
  const { backgroundMusic, isMuted } = useAudio();
  
  // console.log("Game rendering - selectedCar:", selectedCar, "gamePhase:", gamePhase);
  
  // Auto-select a car for testing purposes when in menu phase
  useEffect(() => {
    if (gamePhase === 'menu' && !selectedCar) {
      console.log("Auto-selecting sportsCar for testing");
      selectCar('sportsCar');
    }
  }, [gamePhase, selectedCar, selectCar]);
  
  // Multiplayer state for remote cars using primitive selectors to avoid re-renders
  const remoteCarStates = useMultiplayer((state) => state.remoteCarStates);
  const currentLobby = useMultiplayer((state) => state.currentLobby);
  const localPlayerId = useMultiplayer((state) => state.localPlayerId);
  const isConnected = useMultiplayer((state) => state.connectionStatus === 'connected');
  
  const players = currentLobby?.players || {} as Record<string, any>;
  
  // Create stable reference to background music
  const bgmRef = useRef<HTMLAudioElement | null>(null);
  const isPlayingRef = useRef(false);
  
  // Update bgm ref when backgroundMusic becomes available
  useEffect(() => {
    if (backgroundMusic && !bgmRef.current) {
      bgmRef.current = backgroundMusic;
      bgmRef.current.loop = true;
      bgmRef.current.volume = 0.3;
    }
  }, [backgroundMusic]);

  // Handle background music playing state based on game phase and mute status
  useEffect(() => {
    const shouldPlay = gamePhase === 'racing' && !isMuted;
    
    if (bgmRef.current) {
      if (shouldPlay && !isPlayingRef.current) {
        bgmRef.current.play().catch(console.log);
        isPlayingRef.current = true;
      } else if (!shouldPlay && isPlayingRef.current) {
        bgmRef.current.pause();
        isPlayingRef.current = false;
      }
    }
  }, [gamePhase, isMuted]);
  
  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (bgmRef.current && isPlayingRef.current) {
        bgmRef.current.pause();
        isPlayingRef.current = false;
      }
    };
  }, []);

  return (
    <>
      {/* Lighting */}
      <ambientLight intensity={0.4} />
      <directionalLight
        position={[10, 10, 5]}
        intensity={1}
        castShadow
        shadow-mapSize-width={2048}
        shadow-mapSize-height={2048}
        shadow-camera-far={50}
        shadow-camera-left={-20}
        shadow-camera-right={20}
        shadow-camera-top={20}
        shadow-camera-bottom={-20}
      />

      <Physics
        gravity={[0, -9.81, 0]}
        defaultContactMaterial={{
          friction: 0.4,
          restitution: 0.1
        }}
        allowSleep={false}
        iterations={5}
        tolerance={0.01}
        broadphase="SAP"
      >
        <RaceTrack />
        {selectedCar && <Car carType={selectedCar} />}
      </Physics>

      {/* Remote cars (outside physics for kinematic movement) */}
      {isConnected && remoteCarStates && Object.entries(remoteCarStates).map(([playerId, carState]) => {
        // Get player data for this remote car
        const player = (players as Record<string, any>)[playerId];
        if (!player || playerId === localPlayerId) {
          return null; // Skip if no player data or if it's our own car
        }

        // Only render if we have valid position data
        if (!carState.position || carState.position.length !== 3) {
          return null;
        }

        return (
          <RemoteCar
            key={playerId}
            playerId={playerId}
            carType={player.carType || 'sportsCar'}
            position={carState.position}
            rotation={carState.rotation || [0, 0, 0]}
            velocity={carState.velocity || [0, 0, 0]}
            timestamp={carState.timestamp || Date.now()}
            playerName={player.name}
          />
        );
      })}

      <CameraController />
    </>
  );
}
