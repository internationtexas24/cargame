import * as THREE from "three";

// Utility functions for physics calculations

export function calculateDrag(velocity: THREE.Vector3, dragCoefficient: number = 0.02): THREE.Vector3 {
  const speed = velocity.length();
  if (speed === 0) return new THREE.Vector3(0, 0, 0);
  
  const dragMagnitude = dragCoefficient * speed * speed;
  const dragDirection = velocity.clone().normalize().negate();
  
  return dragDirection.multiplyScalar(dragMagnitude);
}

export function applyFriction(velocity: THREE.Vector3, frictionCoefficient: number = 0.1): THREE.Vector3 {
  return velocity.clone().multiplyScalar(1 - frictionCoefficient);
}

export function calculateEngineForce(throttle: number, maxForce: number): number {
  return Math.max(0, Math.min(1, throttle)) * maxForce;
}

export function calculateSteeringAngle(input: number, maxAngle: number = Math.PI / 6): number {
  return Math.max(-1, Math.min(1, input)) * maxAngle;
}

export function formatTime(timeMs: number): string {
  const seconds = Math.floor(timeMs / 1000);
  const milliseconds = Math.floor((timeMs % 1000) / 10);
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  
  if (minutes > 0) {
    return `${minutes}:${remainingSeconds.toString().padStart(2, '0')}.${milliseconds.toString().padStart(2, '0')}`;
  }
  return `${remainingSeconds}.${milliseconds.toString().padStart(2, '0')}s`;
}

export function checkCollisionAABB(
  pos1: THREE.Vector3,
  size1: THREE.Vector3,
  pos2: THREE.Vector3,
  size2: THREE.Vector3
): boolean {
  return (
    Math.abs(pos1.x - pos2.x) <= (size1.x + size2.x) / 2 &&
    Math.abs(pos1.y - pos2.y) <= (size1.y + size2.y) / 2 &&
    Math.abs(pos1.z - pos2.z) <= (size1.z + size2.z) / 2
  );
}

export function calculateCarPhysics(
  velocity: THREE.Vector3,
  acceleration: number,
  steering: number,
  braking: number,
  carData: { maxSpeed: number; acceleration: number; handling: number; weight: number }
): {
  newVelocity: THREE.Vector3;
  angularVelocity: number;
} {
  const currentSpeed = velocity.length();
  const maxSpeed = carData.maxSpeed / 10; // Scale down for game
  
  // Calculate engine force
  const engineForce = acceleration * carData.acceleration * 10;
  
  // Calculate drag
  const dragForce = currentSpeed * currentSpeed * 0.01;
  
  // Apply acceleration
  let newSpeed = currentSpeed + (engineForce - dragForce) * 0.016; // 60fps
  
  // Apply braking
  if (braking > 0) {
    newSpeed *= (1 - braking * 0.05);
  }
  
  // Limit speed
  newSpeed = Math.min(newSpeed, maxSpeed);
  newSpeed = Math.max(newSpeed, 0);
  
  // Calculate new velocity direction
  const direction = velocity.length() > 0 ? velocity.clone().normalize() : new THREE.Vector3(0, 0, -1);
  const newVelocity = direction.multiplyScalar(newSpeed);
  
  // Calculate angular velocity for steering
  const angularVelocity = steering * carData.handling * 0.1 * Math.min(currentSpeed / 5, 1);
  
  return {
    newVelocity,
    angularVelocity
  };
}
