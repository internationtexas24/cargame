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
                shadows
                camera={{
                  position: [0, 8, 15],
                  fov: 75,
                  near: 0.1,
                  far: 1000
                }}
                gl={{
                  antialias: true,
                  alpha: false,
                  powerPreference: "default"
                }}
                onCreated={({ gl }) => {
                  console.log('WebGL context created successfully');
                  gl.shadowMap.enabled = true;
                  gl.shadowMap.type = (gl as any).PCFSoftShadowMap;
                }}
                fallback={<div style={{ 
                  position: 'fixed', 
                  top: '50%', 
                  left: '50%', 
                  transform: 'translate(-50%, -50%)',
                  color: 'white', 
                  fontSize: '18px',
                  textAlign: 'center'
                }}>
                  Loading Racing Simulator...
                </div>}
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
