import { round1, type Camera, type Point } from '../types';

export function screenToWorld(clientX: number, clientY: number, cam: Camera): Point {
  return {
    x: round1((clientX - cam.x) / cam.scale),
    y: round1((clientY - cam.y) / cam.scale),
  };
}

export function applyCamera(ctx: CanvasRenderingContext2D, cam: Camera, dpr: number) {
  ctx.setTransform(cam.scale * dpr, 0, 0, cam.scale * dpr, cam.x * dpr, cam.y * dpr);
}