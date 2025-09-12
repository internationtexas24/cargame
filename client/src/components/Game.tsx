import { useEffect } from "react";
import { Physics } from "@react-three/cannon";
import RaceTrack from "./RaceTrack";
import Car from "./Car";
import CameraController from "./CameraController";
import { useRacing } from "../lib/stores/useRacing";
import { useAudio } from "../lib/stores/useAudio";

export default function Game() {
  const { selectedCar, resetCarPosition, gamePhase } = useRacing();
  const { backgroundMusic, isMuted } = useAudio();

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

      <CameraController />
    </>
  );
}
