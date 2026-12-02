/** WebGL2 instanced mark renderer: one draw call for every cell, any count (tested to millions). */
import type { ShapeId } from '../types';

const VS = `#version 300 es
in vec2 a_corner;      // unit quad corner in [-1, 1]
in vec2 a_pos;         // world centre
in float a_size;       // world diameter
in vec4 a_color;
uniform vec2 u_scale;  // world -> css px scale (k, k)
uniform vec2 u_trans;  // css px translation
uniform vec2 u_view;   // css px viewport size
uniform float u_gap;   // fraction of diameter to leave as gap
out vec2 v_uv;
out vec4 v_color;
out float v_px;
void main() {
  float px = max(a_size * u_scale.x * (1.0 - u_gap), 1.0);
  vec2 centre = a_pos * u_scale + u_trans;
  vec2 p = centre + a_corner * 0.5 * px;
  vec2 clip = (p / u_view) * 2.0 - 1.0;
  gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
  v_uv = a_corner;
  v_color = a_color;
  v_px = px;
}`;

const FS = `#version 300 es
precision highp float;
in vec2 v_uv;
in vec4 v_color;
in float v_px;
uniform int u_shape;   // 0 circle, 1 square, 2 hexagon
out vec4 outColor;
void main() {
  float aa = 2.0 / max(v_px, 1.0);
  float d;
  if (u_shape == 0) d = length(v_uv);
  else if (u_shape == 1) d = max(abs(v_uv.x), abs(v_uv.y));
  else { vec2 q = abs(v_uv); d = max(q.x * 0.8660254 + q.y * 0.5, q.y); }
  float a = v_px < 3.0 ? 1.0 : 1.0 - smoothstep(1.0 - aa, 1.0, d);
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
  private bufPos: WebGLBuffer; private bufSize: WebGLBuffer; private bufColor: WebGLBuffer;
  private count = 0;
  private u: Record<string, WebGLUniformLocation | null> = {};
  shape: ShapeId = 'circle';
  background: [number, number, number] = [1, 1, 1];

  constructor(readonly canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL2 is not available in this browser');
    this.gl = gl;
    const p = gl.createProgram()!;
    gl.attachShader(p, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(p, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p) ?? 'link error');
    this.prog = p;
    for (const n of ['u_scale', 'u_trans', 'u_view', 'u_shape', 'u_gap']) this.u[n] = gl.getUniformLocation(p, n);
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const quad = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quad);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    this.attr('a_corner', 2, gl.FLOAT, false, 0);
    this.bufPos = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPos); this.attr('a_pos', 2, gl.FLOAT, false, 1);
    this.bufSize = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufSize); this.attr('a_size', 1, gl.FLOAT, false, 1);
    this.bufColor = gl.createBuffer()!; gl.bindBuffer(gl.ARRAY_BUFFER, this.bufColor); this.attr('a_color', 4, gl.UNSIGNED_BYTE, true, 1);
    gl.bindVertexArray(null);
  }

  private attr(name: string, size: number, type: number, norm: boolean, divisor: number) {
    const gl = this.gl; const loc = gl.getAttribLocation(this.prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, type, norm, 0, 0);
    gl.vertexAttribDivisor(loc, divisor);
  }

  setGeometry(px: Float32Array, py: Float32Array, size: Float32Array) {
    const gl = this.gl; const n = px.length;
    const pos = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) { pos[2 * i] = px[i]; pos[2 * i + 1] = py[i]; }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufPos); gl.bufferData(gl.ARRAY_BUFFER, pos, gl.STATIC_DRAW);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bufSize); gl.bufferData(gl.ARRAY_BUFFER, size, gl.STATIC_DRAW);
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
    gl.clear(gl.COLOR_BUFFER_BIT);
    if (!this.count) return;
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    gl.useProgram(this.prog);
    gl.uniform2f(this.u.u_scale, t.k, t.k);
    gl.uniform2f(this.u.u_trans, t.x, t.y);
    gl.uniform2f(this.u.u_view, w, h);
    gl.uniform1i(this.u.u_shape, this.shape === 'circle' ? 0 : this.shape === 'square' ? 1 : 2);
    gl.uniform1f(this.u.u_gap, this.shape === 'circle' ? 0.0 : 0.06);
    gl.bindVertexArray(this.vao);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, this.count);
    gl.bindVertexArray(null);
  }
}
