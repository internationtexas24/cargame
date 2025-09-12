import { usePlane, useBox } from "@react-three/cannon";
import { useTexture } from "@react-three/drei";
import * as THREE from "three";

export default function RaceTrack() {
  // Ground plane
  const [groundRef] = usePlane(() => ({
    rotation: [-Math.PI / 2, 0, 0],
    position: [0, 0, 0],
    material: { friction: 0.8, restitution: 0.1 }
  }));

  // Track boundaries - outer walls
  const [outerWall1] = useBox(() => ({
    position: [-25, 1, 0],
    args: [2, 2, 100],
    type: 'Static'
  }));

  const [outerWall2] = useBox(() => ({
    position: [25, 1, 0],
    args: [2, 2, 100],
    type: 'Static'
  }));

  const [outerWall3] = useBox(() => ({
    position: [0, 1, -50],
    args: [50, 2, 2],
    type: 'Static'
  }));

  const [outerWall4] = useBox(() => ({
    position: [0, 1, 50],
    args: [50, 2, 2],
    type: 'Static'
  }));

  // Inner track barriers
  const [innerWall1] = useBox(() => ({
    position: [-15, 1, 0],
    args: [2, 2, 60],
    type: 'Static'
  }));

  const [innerWall2] = useBox(() => ({
    position: [15, 1, 0],
    args: [2, 2, 60],
    type: 'Static'
  }));

  const [innerWall3] = useBox(() => ({
    position: [0, 1, -30],
    args: [30, 2, 2],
    type: 'Static'
  }));

  const [innerWall4] = useBox(() => ({
    position: [0, 1, 30],
    args: [30, 2, 2],
    type: 'Static'
  }));

  // Load textures
  const asphaltTexture = useTexture("/textures/asphalt.png");
  const grassTexture = useTexture("/textures/grass.png");

  // Configure texture repeating
  asphaltTexture.wrapS = asphaltTexture.wrapT = THREE.RepeatWrapping;
  asphaltTexture.repeat.set(10, 10);
  
  grassTexture.wrapS = grassTexture.wrapT = THREE.RepeatWrapping;
  grassTexture.repeat.set(20, 20);

  return (
    <>
      {/* Ground - grass base */}
      <mesh ref={groundRef} receiveShadow>
        <planeGeometry args={[200, 200]} />
        <meshLambertMaterial map={grassTexture} />
      </mesh>

      {/* Race track surface */}
      <mesh position={[0, 0.01, 0]} receiveShadow>
        <ringGeometry args={[12, 22, 32]} />
        <meshLambertMaterial map={asphaltTexture} />
      </mesh>

      {/* Track barriers - outer walls */}
      <mesh ref={outerWall1}>
        <boxGeometry args={[2, 2, 100]} />
        <meshStandardMaterial color="#cc0000" />
      </mesh>
      <mesh ref={outerWall2}>
        <boxGeometry args={[2, 2, 100]} />
        <meshStandardMaterial color="#cc0000" />
      </mesh>
      <mesh ref={outerWall3}>
        <boxGeometry args={[50, 2, 2]} />
        <meshStandardMaterial color="#cc0000" />
      </mesh>
      <mesh ref={outerWall4}>
        <boxGeometry args={[50, 2, 2]} />
        <meshStandardMaterial color="#cc0000" />
      </mesh>

      {/* Inner barriers */}
      <mesh ref={innerWall1}>
        <boxGeometry args={[2, 2, 60]} />
        <meshStandardMaterial color="#cccccc" />
      </mesh>
      <mesh ref={innerWall2}>
        <boxGeometry args={[2, 2, 60]} />
        <meshStandardMaterial color="#cccccc" />
      </mesh>
      <mesh ref={innerWall3}>
        <boxGeometry args={[30, 2, 2]} />
        <meshStandardMaterial color="#cccccc" />
      </mesh>
      <mesh ref={innerWall4}>
        <boxGeometry args={[30, 2, 2]} />
        <meshStandardMaterial color="#cccccc" />
      </mesh>

      {/* Start/Finish line */}
      <mesh position={[0, 0.02, -20]} receiveShadow>
        <planeGeometry args={[4, 1]} rotation={[-Math.PI / 2, 0, 0]} />
        <meshStandardMaterial color="#ffffff" />
      </mesh>

      {/* Checkered pattern on start/finish line */}
      <mesh position={[0, 0.03, -20]}>
        <planeGeometry args={[4, 1]} rotation={[-Math.PI / 2, 0, 0]} />
        <meshStandardMaterial color="#000000" transparent opacity={0.5} />
      </mesh>
    </>
  );
}
