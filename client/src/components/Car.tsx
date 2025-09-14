import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useBox } from "@react-three/cannon";
import { useKeyboardControls } from "@react-three/drei";
import * as THREE from "three";
import { useRacing } from "../lib/stores/useRacing";
import { useAudio } from "../lib/stores/useAudio";
import { carData } from "../lib/carData";

interface CarProps {
  carType: string;
}

export default function Car({ carType }: CarProps) {
  const { camera } = useThree();
  const car = carData[carType];
  const { 
    updateSpeed, 
    updatePosition, 
    checkLapCompletion, 
    resetCarPosition: resetPosition,
    gamePhase 
  } = useRacing();
  const { playHit, isMuted } = useAudio();

  // Car physics body with better stability
  const [ref, api] = useBox(() => ({
    mass: 2,
    position: [0, 0.5, -18],
    args: [2, 1, 4],
    material: { friction: 0.7, restitution: 0.1 },
    linearDamping: 0.4,
    angularDamping: 0.6,
    fixedRotation: false,
    allowSleep: false
  }));

  // Car state
  const velocity = useRef([0, 0, 0]);
  const position = useRef([0, 1, -18]);
  const engineSound = useRef<HTMLAudioElement | null>(null);

  // Get keyboard controls
  const forward = useKeyboardControls((state) => state.forward);
  const backward = useKeyboardControls((state) => state.backward);
  const left = useKeyboardControls((state) => state.left);
  const right = useKeyboardControls((state) => state.right);
  const brake = useKeyboardControls((state) => state.brake);
  const reset = useKeyboardControls((state) => state.reset);

  // Subscribe to physics updates
  useEffect(() => {
    const unsubscribeVelocity = api.velocity.subscribe((v) => {
      velocity.current = v;
      const speed = Math.sqrt(v[0] * v[0] + v[2] * v[2]) * 2.237; // Convert to MPH
      updateSpeed(speed);
    });

    const unsubscribePosition = api.position.subscribe((p) => {
      position.current = p;
      updatePosition(p);
      checkLapCompletion(p[0], p[2]);
    });

    return () => {
      unsubscribeVelocity();
      unsubscribePosition();
    };
  }, [api, updateSpeed, updatePosition, checkLapCompletion]);

  // Handle collision sounds
  useEffect(() => {
    const handleCollision = () => {
      if (!isMuted) {
        playHit();
      }
    };

    // We'll trigger collision sound when velocity changes dramatically
    // This is a simplified collision detection
    let lastVelocityMagnitude = 0;
    const checkCollision = () => {
      const currentMagnitude = Math.sqrt(
        velocity.current[0] ** 2 + 
        velocity.current[1] ** 2 + 
        velocity.current[2] ** 2
      );
      
      if (Math.abs(currentMagnitude - lastVelocityMagnitude) > 5) {
        handleCollision();
      }
      
      lastVelocityMagnitude = currentMagnitude;
    };

    const interval = setInterval(checkCollision, 100);
    return () => clearInterval(interval);
  }, [isMuted, playHit]);

  // Reset car position
  useEffect(() => {
    if (reset && (gamePhase === 'racing' || gamePhase === 'menu')) {
      api.position.set(0, 0.5, -18);
      api.velocity.set(0, 0, 0);
      api.angularVelocity.set(0, 0, 0);
      resetPosition();
      console.log("Car position reset");
    }
  }, [reset, api, resetPosition, gamePhase]);

  // Car physics and movement
  useFrame((state, delta) => {
    // Allow movement in racing phase or menu phase (for testing)
    if (gamePhase !== 'racing' && gamePhase !== 'menu') return;

    const [vx, vy, vz] = velocity.current;
    const speed = Math.sqrt(vx * vx + vz * vz);

    // Engine force - stable and controlled
    const engineForce = 15;
    const steeringForce = 8;
    
    if (forward) {
      console.log("Moving forward");
      api.applyLocalImpulse([0, 0, -engineForce * delta], [0, 0, -2]);
    } else if (backward) {
      console.log("Moving backward");
      api.applyLocalImpulse([0, 0, engineForce * 0.7 * delta], [0, 0, -2]);
    }

    // Steering - responsive to speed
    if (speed > 0.5) {
      const steeringStrength = Math.min(speed * 2, 10);
      if (left) {
        console.log("Steering left");
        api.applyTorque([0, steeringStrength * delta, 0]);
      } else if (right) {
        console.log("Steering right");
        api.applyTorque([0, -steeringStrength * delta, 0]);
      }
    }

    // Braking
    if (brake && speed > 0.1) {
      const brakeStrength = 8;
      const direction = new THREE.Vector3(vx, 0, vz).normalize();
      api.applyImpulse([
        -direction.x * brakeStrength * delta,
        0,
        -direction.z * brakeStrength * delta
      ], [0, 0, 0]);
      console.log("Braking applied");
    }

    // Apply speed limit as gentle counter-force instead of hard velocity override
    const maxSpeed = car.maxSpeed / 10;
    if (speed > maxSpeed) {
      const excessSpeed = speed - maxSpeed;
      const direction = new THREE.Vector3(vx, 0, vz).normalize();
      const limitForce = excessSpeed * 2; // Gentle speed limiting
      api.applyImpulse([
        -direction.x * limitForce * delta,
        0,
        -direction.z * limitForce * delta
      ], [0, 0, 0]);
    }
  });

  return (
    <mesh ref={ref as any} castShadow receiveShadow>
      {/* Car body */}
      <boxGeometry args={[2, 1, 4]} />
      <meshStandardMaterial color={car.color} />
      
      {/* Car details */}
      {/* Front windshield */}
      <mesh position={[0, 0.3, 1.5]}>
        <boxGeometry args={[1.8, 0.1, 0.8]} />
        <meshStandardMaterial color="#222222" transparent opacity={0.7} />
      </mesh>
      
      {/* Wheels */}
      <mesh position={[-0.8, -0.3, 1.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
      <mesh position={[0.8, -0.3, 1.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
      <mesh position={[-0.8, -0.3, -1.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
      <mesh position={[0.8, -0.3, -1.2]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.3, 0.3, 0.2, 8]} />
        <meshStandardMaterial color="#333333" />
      </mesh>
    </mesh>
  );
}
