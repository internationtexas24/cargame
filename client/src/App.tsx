import { Canvas } from "@react-three/fiber";
import { Suspense, useEffect, useState } from "react";
import { KeyboardControls } from "@react-three/drei";
import { useAudio } from "./lib/stores/useAudio";
import { useRacing } from "./lib/stores/useRacing";
import { useMultiplayer } from "./lib/stores/useMultiplayer";
import "@fontsource/inter";
import Game from "./components/Game";
import LobbyMenu from "./components/LobbyMenu";
import GameUI from "./components/GameUI";

// Define control keys for racing
const controls = [
  { name: "forward", keys: ["KeyW", "ArrowUp"] },
  { name: "backward", keys: ["KeyS", "ArrowDown"] },
  { name: "left", keys: ["KeyA", "ArrowLeft"] },
  { name: "right", keys: ["KeyD", "ArrowRight"] },
  { name: "brake", keys: ["Space"] },
  { name: "reset", keys: ["KeyR"] },
  { name: "camera", keys: ["KeyC"] },
  { name: "pause", keys: ["Escape"] },
];

function App() {
  const { gamePhase } = useRacing();
  const { connectionStatus, remoteCarStates } = useMultiplayer();
  const [showCanvas, setShowCanvas] = useState(false);
  
  // Verify remote car data structures are accessible
  useEffect(() => {
    console.log("Multiplayer connection status:", connectionStatus);
    console.log("Remote car states available:", Object.keys(remoteCarStates).length, "cars");
  }, [connectionStatus, remoteCarStates]);

  // Show the canvas once everything is loaded
  useEffect(() => {
    setShowCanvas(true);
  }, []);

  return (
    <div style={{ width: '100vw', height: '100vh', position: 'relative', overflow: 'hidden' }}>
      {showCanvas && (
        <KeyboardControls map={controls}>
          {gamePhase === 'menu' && <LobbyMenu />}

          {(gamePhase === 'racing' || gamePhase === 'paused' || gamePhase === 'finished' || gamePhase === 'menu') && (
            <>
              <Canvas
                shadows={false}
                camera={{
                  position: [0, 5, 10],
                  fov: 75,
                  near: 0.1,
                  far: 1000
                }}
                gl={{
                  antialias: false,
                  alpha: false,
                  powerPreference: "default",
                  failIfMajorPerformanceCaveat: false,
                  preserveDrawingBuffer: false,
                  stencil: false,
                  depth: true,
                  premultipliedAlpha: false
                }}
                onCreated={({ gl, size }) => {
                  console.log('WebGL context created successfully');
                  console.log('Canvas size:', size);
                }}
                onError={(error) => {
                  console.error('Canvas creation error:', error);
                }}
                fallback={<div style={{ color: 'white', padding: '20px', textAlign: 'center' }}>Loading 3D Scene...</div>}
              >
                <color attach="background" args={["#87CEEB"]} />
                
                <Suspense fallback={null}>
                  <Game />
                </Suspense>
              </Canvas>
              <GameUI />
            </>
          )}
        </KeyboardControls>
      )}
    </div>
  );
}

export default App;
