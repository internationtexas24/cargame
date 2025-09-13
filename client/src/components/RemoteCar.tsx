import { useRef, useEffect, useMemo, useCallback } from "react";
import { useFrame } from "@react-three/fiber";
import { Text } from "@react-three/drei";
import * as THREE from "three";
import { carData } from "../lib/carData";

interface RemoteCarProps {
  playerId: string;
  carType: string;
  position: [number, number, number];
  rotation: [number, number, number];
  velocity: [number, number, number];
  timestamp: number;
  playerName?: string;
}

export default function RemoteCar({ 
  playerId, 
  carType, 
  position, 
  rotation, 
  velocity, 
  timestamp,
  playerName 
}: RemoteCarProps) {
  const meshRef = useRef<THREE.Mesh>(null);
  const nameRef = useRef<THREE.Group>(null);
  
  // Memoize car data for performance
  const car = useMemo(() => carData[carType] || carData.sportsCar, [carType]);
  
  // Memoize material props for performance
  const materialProps = useMemo(() => ({
    carBody: {
      color: car.color,
      transparent: true,
      opacity: 0.9,
      emissive: car.color,
      emissiveIntensity: 0.05
    },
    windshield: {
      color: "#222222",
      transparent: true,
      opacity: 0.6
    },
    wheels: { color: "#333333" },
    outline: {
      color: "#ffffff",
      transparent: true,
      opacity: 0.1,
      side: THREE.BackSide
    }
  }), [car.color]);
  
  // Current interpolated position and rotation
  const currentPosition = useRef<[number, number, number]>([...position]);
  const currentRotation = useRef<[number, number, number]>([...rotation]);
  
  // Buffer for incoming states (150ms buffer for smooth interpolation)
  const stateBuffer = useRef<Array<{
    position: [number, number, number];
    rotation: [number, number, number];
    velocity: [number, number, number];
    timestamp: number;
    receivedAt: number;
  }>>([]);
  
  // Performance tracking
  const lastUpdateTime = useRef(Date.now());
  
  // Buffer incoming state updates
  useEffect(() => {
    const now = Date.now();
    
    // Add new state to buffer with receive timestamp
    stateBuffer.current.push({
      position: [...position],
      rotation: [...rotation],
      velocity: [...velocity],
      timestamp,
      receivedAt: now
    });
    
    // Keep buffer size manageable (max 10 states, ~500ms at 20Hz)
    if (stateBuffer.current.length > 10) {
      stateBuffer.current.shift();
    }
    
    // Sort buffer by receivedAt for consistent interpolation timing
    stateBuffer.current.sort((a, b) => a.receivedAt - b.receivedAt);
    
    lastUpdateTime.current = now;
  }, [position, rotation, velocity, timestamp]);
  
  // Smooth interpolation using buffered states
  useFrame((state, delta) => {
    if (!meshRef.current) return;
    
    const now = Date.now();
    const bufferTime = 150; // 150ms buffer for smooth interpolation
    const targetTime = now - bufferTime;
    
    // Find appropriate states to interpolate between
    let beforeState = null;
    let afterState = null;
    
    for (let i = 0; i < stateBuffer.current.length - 1; i++) {
      const current = stateBuffer.current[i];
      const next = stateBuffer.current[i + 1];
      
      if (current.receivedAt <= targetTime && next.receivedAt >= targetTime) {
        beforeState = current;
        afterState = next;
        break;
      }
    }
    
    // If no interpolation pair found, use the most recent state
    if (!beforeState || !afterState) {
      if (stateBuffer.current.length > 0) {
        const latest = stateBuffer.current[stateBuffer.current.length - 1];
        currentPosition.current = [...latest.position];
        currentRotation.current = [...latest.rotation];
      }
    } else {
      // Perform linear interpolation
      const timeDiff = afterState.receivedAt - beforeState.receivedAt;
      const progress = timeDiff > 0 ? (targetTime - beforeState.receivedAt) / timeDiff : 0;
      const clampedProgress = Math.max(0, Math.min(1, progress));
      
      // Interpolate position
      currentPosition.current = [
        THREE.MathUtils.lerp(beforeState.position[0], afterState.position[0], clampedProgress),
        THREE.MathUtils.lerp(beforeState.position[1], afterState.position[1], clampedProgress),
        THREE.MathUtils.lerp(beforeState.position[2], afterState.position[2], clampedProgress)
      ];
      
      // Interpolate rotation (handle angle wrapping)
      currentRotation.current = [
        THREE.MathUtils.lerp(beforeState.rotation[0], afterState.rotation[0], clampedProgress),
        lerpAngle(beforeState.rotation[1], afterState.rotation[1], clampedProgress),
        THREE.MathUtils.lerp(beforeState.rotation[2], afterState.rotation[2], clampedProgress)
      ];
    }
    
    // Apply interpolated transform
    meshRef.current.position.set(...currentPosition.current);
    meshRef.current.rotation.set(...currentRotation.current);
    
    // Update player name billboard to face camera and follow car
    if (nameRef.current && state.camera) {
      nameRef.current.position.set(...currentPosition.current);
      nameRef.current.lookAt(state.camera.position);
    }
    
    // Clean old buffer entries (older than 1 second)
    const cutoffTime = now - 1000;
    stateBuffer.current = stateBuffer.current.filter(state => state.receivedAt > cutoffTime);
  });
  
  // Memoized helper function for angle interpolation (handles wrapping)
  const lerpAngle = useCallback((a: number, b: number, t: number): number => {
    const diff = ((b - a + Math.PI) % (2 * Math.PI)) - Math.PI;
    return a + diff * t;
  }, []);
  
  return (
    <group>
      {/* Remote car mesh with subtle visual differences */}
      <mesh 
        ref={meshRef} 
        castShadow 
        receiveShadow
        position={position}
        rotation={rotation}
      >
        {/* Car body - slightly more transparent to distinguish from local player */}
        <boxGeometry args={[2, 1, 4]} />
        <meshStandardMaterial {...materialProps.carBody} />
        
        {/* Car details */}
        {/* Front windshield */}
        <mesh position={[0, 0.3, 1.5]}>
          <boxGeometry args={[1.8, 0.1, 0.8]} />
          <meshStandardMaterial {...materialProps.windshield} />
        </mesh>
        
        {/* Wheels */}
        <mesh position={[-0.8, -0.3, 1.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
          <meshStandardMaterial {...materialProps.wheels} />
        </mesh>
        <mesh position={[0.8, -0.3, 1.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
          <meshStandardMaterial {...materialProps.wheels} />
        </mesh>
        <mesh position={[-0.8, -0.3, -1.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
          <meshStandardMaterial {...materialProps.wheels} />
        </mesh>
        <mesh position={[0.8, -0.3, -1.2]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
          <meshStandardMaterial {...materialProps.wheels} />
        </mesh>
        
        {/* Visual indicator outline for remote cars */}
        <mesh position={[0, 0, 0]} scale={[1.05, 1.05, 1.05]}>
          <boxGeometry args={[2, 1, 4]} />
          <meshBasicMaterial {...materialProps.outline} />
        </mesh>
      </mesh>
      
      {/* Player name label floating above car */}
      {playerName && (
        <group ref={nameRef} position={[...position]} rotation={[0, 0, 0]}>
          <group position={[0, 2.5, 0]}>
            {/* Background for text readability */}
            <mesh position={[0, 0, -0.01]}>
              <planeGeometry args={[playerName.length * 0.15 + 0.6, 0.4]} />
              <meshBasicMaterial 
                color="#000000" 
                transparent 
                opacity={0.8}
              />
            </mesh>
            {/* Actual text using drei Text component */}
            <Text
              position={[0, 0, 0.01]}
              fontSize={0.25}
              color="#ffffff"
              anchorX="center"
              anchorY="middle"
              font="/fonts/inter.json"
            >
              {playerName}
            </Text>
          </group>
        </group>
      )}
    </group>
  );
}