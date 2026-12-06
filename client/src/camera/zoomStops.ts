/**
 * The pad's one zoom button (Michael, 6 Dec, A): each press takes the next of near, middle and far that is
 * farther than now, and from far (or anything past it) comes round to near. A zoom left between two stops by
 * the wheel goes on out to the next one rather than jumping back, so a press always moves the camera.
 */
export function nextZoomStop(zoom: number, near: number, far: number): number {
  const stops = [near, 1, far].sort((a, b) => a - b);
  return stops.find((s) => s > zoom + 0.01) ?? stops[0];
}
