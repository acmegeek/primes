/** WebGL2 instanced mark renderer: one draw call for every cell, any count (tested to millions). */
import type { ShapeId } from '../types';
import { HAIRLINE, hexQuadScale, isHex } from './hex';

const VS = `#version 300 es
in vec2 a_corner;      // unit quad corner in [-1, 1]
in vec2 a_pos;         // world centre
in float a_size;       // world diameter
in vec4 a_color;
in float a_depth;      // 3-D layouts: -1 (far) .. 1 (near); 0 for flat layouts
uniform vec2 u_scale;  // world -> css px scale (k, k)
uniform vec2 u_trans;  // css px translation
uniform vec2 u_view;   // css px viewport size
uniform float u_gap;   // fraction of diameter to leave as gap
uniform vec2 u_quad;   // instance-quad size as a multiple of a_size (hexes may be taller than wide)
uniform float u_fog;   // 0 for flat layouts; fades far marks toward the background
uniform vec3 u_bg;
out vec2 v_uv;
out vec4 v_color;
out float v_px;
void main() {
  vec2 pix = max(a_size * u_scale * (1.0 - u_gap) * u_quad, vec2(1.0));
  vec2 centre = a_pos * u_scale + u_trans;
  vec2 p = centre + a_corner * 0.5 * pix;
  vec2 clip = (p / u_view) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, -a_depth * 0.98, 1.0);
  v_uv = a_corner;
  v_px = min(pix.x, pix.y);
  float far = 0.5 - 0.5 * a_depth;
  v_color = vec4(mix(a_color.rgb, u_bg, u_fog * far), a_color.a);
}`;

const FS = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec4 v_color;
in float v_px;
uniform int u_shape;   // 0 circle, 1 square, 2 hexagon (pointy-top)
uniform float u_dpr;   // device pixels per css px: the soft edge is one DEVICE pixel wide, so marks stay crisp on hi-DPI screens
uniform bool u_solid;  // depth-tested 3-D: no soft edges (they would punch halos into the depth buffer)
out vec4 outColor;
void main() {
  float aa = 2.0 / (max(v_px, 1.0) * u_dpr);
  float d;
  if (u_shape == 0) d = length(v_uv);
  else if (u_shape == 1) d = max(abs(v_uv.x), abs(v_uv.y));
  else {
    // Regular pointy-top hex in a square whose side is the vertex-to-vertex diameter.
    vec2 q = abs(v_uv);
    d = max(q.x * 1.1547005, q.x * 0.5773503 + q.y);
  }
  float a = v_px < 3.0 ? 1.0 : 1.0 - smoothstep(1.0 - aa, 1.0, d);
  if (u_solid) { if (d > 1.0 || v_color.a < 0.01) discard; a = 1.0; }
  if (a <= 0.0) discard;
  outColor = vec4(v_color.rgb * a, v_color.a * a);
}`;

function compile(gl: WebGL2RenderingContext, type: number, src: string) {
  const s = gl.createShader(type)!;
  gl.shaderSource(s, src); gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? 'shader error');
  return s;
}

export interface Transform { k: number; x: number; y: number }

export class MarkRenderer {
  readonly gl: WebGL2RenderingContext;
  private prog: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private bufPos: WebGLBuffer; private bufSize: WebGLBuffer; private bufColor: WebGLBuffer; private bufDepth: WebGLBuffer;
  private count = 0;
  private depth = false;
  private u: Record<string, WebGLUniformLocation | null> = {};
  shape: ShapeId = 'circle';
  /** When true, hexes are sized to tile the triangle's half-offset rows. */
  tileHex = false;
  background: [number, number, number] = [1, 1, 1];

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, depth: true, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is not available in this browser');
    this.gl = gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link error');
    this.prog = p;
    for (const n of ['u_scale', 'u_trans', 'u_view', 'u_shape', 'u_gap', 'u_quad', 'u_fog', 'u_bg', 'u_solid', 'u_dpr']) this.u[n] = gl.getUniformLocation(p, n);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.attr('a_corner', 2, gl.FLOAT, false, 0);
    this.bufPos = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPos); this.attr('a_pos', 2, gl.FLOAT, false, 1);
    this.bufSize = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufSize); this.attr('a_size', 1, gl.FLOAT, false, 1);
    this.bufColor = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufColor); this.attr('a_color', 4, gl.UNSIGNED_BYTE, true, 1);
    this.bufDepth = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufDepth); this.attr('a_depth', 1, gl.FLOAT, false, 1);
    gl.bindVertexArray(null);
  }

  /** Free the GPU objects and give the context back (browsers cap live WebGL contexts at ~16). */
  dispose() {
    const gl = this.gl;
    for (const b of [this.bufPos, this.bufSize, this.bufColor, this.bufDepth]) gl.deleteBuffer(b);
    gl.deleteVertexArray(this.vao); gl.deleteProgram(this.prog);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    this.count = 0;
  }

  private attr(name: string, size: number, type: number, norm: boolean, divisor: number) {
    const gl = this.gl; const loc = gl.getAttribLocation(this.prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
    gl.vertexAttribDivisor(loc, divisor);
  }

  private pos = new Float32Array(0);
  /** Screen-plane positions (already projected for 3-D) and optional depth in [-1, 1]. */
  setGeometry(px: Float32Array, py: Float32Array, size: Float32Array | null, depth: Float32Array | null = null) {
    const gl = this.gl; const n = px.length;
    if (this.pos.length !== n * 2) this.pos = new Float32Array(n * 2);
    const pos = this.pos;
    for (let i = 0; i < n; i++) { pos[2 * i] = px[i]; pos[2 * i + 1] = py[i]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.DYNAMIC_DRAW);
    if (size) { gl.bindBuffer(gl.ARRAY_BUFFER, this.bufSize); gl.bufferData(gl.ARRAY_BUFFER, size, gl.STATIC_DRAW); }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufDepth); gl.bufferData(gl.ARRAY_BUFFER, depth ?? new Float32Array(n), gl.DYNAMIC_DRAW);
    this.depth = !!depth;
    this.count = n;
  }

  setColors(rgba: Uint8Array) {
    const gl = this.gl;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufColor); gl.bufferData(gl.ARRAY_BUFFER, rgba, gl.STATIC_DRAW);
  }

  /** Resize backing store to the element's CSS size × devicePixelRatio. Returns css size. */
  resize(): { w: number; h: number } {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = this.canvas.clientWidth, h = this.canvas.clientHeight;
    const bw = Math.max(1, Math.round(w * dpr)), bh = Math.max(1, Math.round(h * dpr));
    if (this.canvas.width !== bw || this.canvas.height !== bh) { this.canvas.width = bw; this.canvas.height = bh; }
    return { w, h };
  }

  draw(t: Transform) {
    const gl = this.gl;
    const { w, h } = this.resize();
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(this.background[0], this.background[1], this.background[2], 1);
    gl.clearDepth(1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (!this.count) return;
    if (this.depth) { gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); } else gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.u_scale, t.k, t.k);
    gl.uniform2f(this.u.u_trans, t.x, t.y);
    gl.uniform2f(this.u.u_view, w, h);
    const shapeId = this.shape === 'circle' ? 0 : this.shape === 'square' ? 1 : 2;
    gl.uniform1i(this.u.u_shape, shapeId);
    gl.uniform1f(this.u.u_gap, this.shape === 'circle' ? 0.0 : this.shape === 'square' ? 0.06 : HAIRLINE);
    const [qx, qy] = isHex(this.shape) ? hexQuadScale(this.shape, this.tileHex) : [1, 1];
    gl.uniform2f(this.u.u_quad, qx, qy);
    gl.uniform1f(this.u.u_fog, this.depth ? 0.55 : 0);
    gl.uniform3f(this.u.u_bg, this.background[0], this.background[1], this.background[2]);
    gl.uniform1i(this.u.u_solid, this.depth ? 1 : 0);
    gl.uniform1f(this.u.u_dpr, this.canvas.width / Math.max(1, w));
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    gl.bindVertexArray(null);
  }
}
