import { useEffect } from "react";
import { Physics } from "@react-three/cannon";
import RaceTrack from "./RaceTrack";
import Car from "./Car";
import RemoteCar from "./RemoteCar";
import CameraController from "./CameraController";
import { useRacing } from "../lib/stores/useRacing";
import { useAudio } from "../lib/stores/useAudio";
import { useRemoteCarStates, useCurrentLobby, useMultiplayerConnection } from "../lib/stores/useMultiplayer";

export default function Game() {
  const { selectedCar, resetCarPosition, gamePhase } = useRacing();
  const { backgroundMusic, isMuted } = useAudio();
  
  // Multiplayer state for remote cars
  const remoteCarStates = useRemoteCarStates();
  const { lobby, players, localPlayerId } = useCurrentLobby();
  const { isConnected } = useMultiplayerConnection();

  // Start background music when game starts
  useEffect(() => {
    if (gamePhase === 'racing' && backgroundMusic && !isMuted) {
      backgroundMusic.loop = true;
      backgroundMusic.volume = 0.3;
      backgroundMusic.play().catch(console.log);
    }

    return () => {
      if (backgroundMusic) {
        backgroundMusic.pause();
      }
    };
  }, [gamePhase, backgroundMusic, isMuted]);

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
        gravity={[0, -30, 0]}
        tolerance={0.001}
        iterations={50}
        broadphase="SAP"
      >
        <RaceTrack />
        {selectedCar && <Car carType={selectedCar} />}
      </Physics>

      {/* Remote cars (outside physics for kinematic movement) */}
      {isConnected && remoteCarStates && Object.entries(remoteCarStates).map(([playerId, carState]) => {
        // Get player data for this remote car
        const player = players[playerId];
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
