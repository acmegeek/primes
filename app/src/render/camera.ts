/** Orthographic orbit camera for the 3-D layouts: projects (px, py, pz) to the screen plane + depth. */
export interface Projection { x: Float32Array; y: Float32Array; depth: Float32Array | null; bounds: [number, number, number, number] }

export class OrbitCamera {
  yaw = 0.6;
  pitch = -0.42;
  private cx = 0; private cy = 0; private cz = 0; private radius = 1;
  private out: Projection | null = null;

  /** Fix the rotation center and the bounding-sphere radius (so the fit does not change while spinning). */
  frame(px: Float32Array, py: Float32Array, pz: Float32Array, size: Float32Array) {
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < px.length; i++) {
      if (px[i] < x0) x0 = px[i]; if (px[i] > x1) x1 = px[i];
      if (py[i] < y0) y0 = py[i]; if (py[i] > y1) y1 = py[i];
      if (pz[i] < z0) z0 = pz[i]; if (pz[i] > z1) z1 = pz[i];
    }
    this.cx = (x0 + x1) / 2; this.cy = (y0 + y1) / 2; this.cz = (z0 + z1) / 2;
    let r2 = 0;
    for (let i = 0; i < px.length; i++) {
      const d = (px[i] - this.cx) ** 2 + (py[i] - this.cy) ** 2 + (pz[i] - this.cz) ** 2;
      if (d > r2) r2 = d;
    }
    let smax = 0; for (let i = 0; i < size.length; i++) if (size[i] > smax) smax = size[i];
    this.radius = Math.sqrt(r2) + smax / 2 || 1;
    this.out = null;
  }

  project(px: Float32Array, py: Float32Array, pz: Float32Array): Projection {
    const n = px.length;
    if (!this.out || this.out.x.length !== n) this.out = { x: new Float32Array(n), y: new Float32Array(n), depth: new Float32Array(n), bounds: [0, 0, 0, 0] };
    const { x, y } = this.out, depth = this.out.depth!;
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), cp = Math.cos(this.pitch), sp = Math.sin(this.pitch);
    const R = this.radius;
    for (let i = 0; i < n; i++) {
      const X = px[i] - this.cx, Y = py[i] - this.cy, Z = pz[i] - this.cz;
      const x1 = X * cy + Z * sy, z1 = -X * sy + Z * cy;     // yaw about the vertical axis
      const y2 = Y * cp - z1 * sp, z2 = Y * sp + z1 * cp;     // pitch about the screen x axis
      x[i] = x1; y[i] = y2; depth[i] = -z2 / R;               // +1 = nearest the viewer
    }
    this.out.bounds = [-R, -R, R, R];
    return this.out;
  }

  rotate(dYaw: number, dPitch: number) {
    this.yaw += dYaw;
    this.pitch = Math.max(-1.55, Math.min(1.55, this.pitch + dPitch));
  }
}
