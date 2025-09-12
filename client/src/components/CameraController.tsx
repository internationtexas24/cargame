import { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { useKeyboardControls } from "@react-three/drei";
import { useRacing } from "../lib/stores/useRacing";
import * as THREE from "three";

export default function CameraController() {
  const { camera } = useThree();
  const { carPosition, gamePhase } = useRacing();
  const cameraMode = useRef<'chase' | 'overhead' | 'cockpit'>('chase');
  const cameraPressed = useKeyboardControls((state) => state.camera);
  const lastCameraPress = useRef(false);

  // Handle camera switching
  useEffect(() => {
    if (cameraPressed && !lastCameraPress.current) {
      switch (cameraMode.current) {
        case 'chase':
          cameraMode.current = 'overhead';
          console.log("Switched to overhead camera");
          break;
        case 'overhead':
          cameraMode.current = 'cockpit';
          console.log("Switched to cockpit camera");
          break;
        case 'cockpit':
          cameraMode.current = 'chase';
          console.log("Switched to chase camera");
          break;
      }
    }
    lastCameraPress.current = cameraPressed;
  }, [cameraPressed]);

  useFrame(() => {
    if (gamePhase !== 'racing' || !carPosition) return;

    const [x, y, z] = carPosition;
    const targetPosition = new THREE.Vector3(x, y, z);

    switch (cameraMode.current) {
      case 'chase':
        // Chase camera - follow behind the car
        const chaseDistance = 8;
        const chaseHeight = 4;
        const chaseTarget = targetPosition.clone();
        const chasePosition = new THREE.Vector3(
          x,
          y + chaseHeight,
          z + chaseDistance
        );
        
        camera.position.lerp(chasePosition, 0.1);
        camera.lookAt(chaseTarget);
        break;

      case 'overhead':
        // Overhead camera - bird's eye view
        const overheadHeight = 20;
        const overheadPosition = new THREE.Vector3(
          x,
          y + overheadHeight,
          z + 5
        );
        
        camera.position.lerp(overheadPosition, 0.1);
        camera.lookAt(targetPosition);
        break;

      case 'cockpit':
        // Cockpit camera - inside the car
        const cockpitHeight = 1.5;
        const cockpitPosition = new THREE.Vector3(
          x,
          y + cockpitHeight,
          z - 1
        );
        
        camera.position.lerp(cockpitPosition, 0.1);
        const lookAhead = new THREE.Vector3(x, y + cockpitHeight, z - 10);
        camera.lookAt(lookAhead);
        break;
    }
  });

  return null;
}
