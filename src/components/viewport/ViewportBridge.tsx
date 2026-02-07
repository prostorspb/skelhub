/**
 * ViewportBridge
 *
 * Internal component that registers Three.js objects with TestBridge.
 * Must be placed inside Canvas component to access useThree.
 */

import { useEffect, useRef } from 'react';
import { useThree } from '@react-three/fiber';
import { registerViewport, unregisterViewport } from '../../utils/testBridge.impl';

interface ViewportBridgeProps {
  controlsRef?: React.RefObject<any>;
}

export function ViewportBridge({ controlsRef }: ViewportBridgeProps) {
  const { gl, camera, scene } = useThree();
  const registeredRef = useRef(false);

  useEffect(() => {
    // Only register once and only in dev mode
    if (registeredRef.current) return;

    const shouldRegister =
      import.meta.env.DEV ||
      import.meta.env.VITE_ENABLE_TEST_BRIDGE === 'true';

    if (!shouldRegister) return;

    // Register viewport with TestBridge
    registerViewport(
      gl.domElement,
      gl,
      camera,
      scene,
      controlsRef?.current
    );

    registeredRef.current = true;

    return () => {
      unregisterViewport();
      registeredRef.current = false;
    };
  }, [gl, camera, scene, controlsRef]);

  // Update controls reference when it changes
  useEffect(() => {
    if (!registeredRef.current) return;

    const shouldRegister =
      import.meta.env.DEV ||
      import.meta.env.VITE_ENABLE_TEST_BRIDGE === 'true';

    if (!shouldRegister) return;

    if (controlsRef?.current) {
      registerViewport(
        gl.domElement,
        gl,
        camera,
        scene,
        controlsRef.current
      );
    }
  }, [controlsRef?.current, gl, camera, scene]);

  // This component doesn't render anything
  return null;
}
