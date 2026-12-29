import { Geometry, Mesh, Program, Renderer, Texture } from 'ogl';

const ART = `${import.meta.env.BASE_URL}art/earth`;

/** The view: `lon` and `lat` of the point in the middle, in radians. Columns of the turn, for the shader and for placing things. */
export const turnOf = (lon: number, lat: number) => {
  const [cl, sl, cp, sp] = [Math.cos(lon), Math.sin(lon), Math.cos(lat), Math.sin(lat)];
  return [cl, -sl * sp, sl * cp, 0, cp, sp, -sl, -cl * sp, cl * cp];
};

const picture = (src: string) =>
  new Promise<HTMLImageElement>((ok, no) => {
    const img = new Image();
    img.onload = () => img.decode().then(() => ok(img), no);
    img.onerror = no;
    img.src = src;
  });

const HALO = /* glsl */ `#version 300 es
precision highp float;
in vec2 p; out vec4 c; uniform float uR;
void main() {
  float d = length(p) / uR - 1.0;
  float e = length(p - vec2(0.015, -0.03)) / uR - 1.0; // a soft shadow on white paper, a little below the ball
  float dim = d < 0.0 ? 0.0 : exp(-max(e, 0.0) * 16.0) * 0.3 + exp(-max(e, 0.0) * 6.0) * 0.07;
  dim *= smoothstep(1.0, 0.88, max(abs(p.x), abs(p.y)));
  c = vec4(vec3(0.06, 0.17, 0.25) * dim, dim);
}`;

const EARTH = /* glsl */ `#version 300 es
precision highp float;
in vec2 vUv; in vec3 n; out vec4 c;
uniform float uLines; uniform sampler2D uEarth; uniform sampler2D uIds; uniform sampler2D uMarks;
// how much of this spot is open to play, and lit up: smooth between the squares of the country map
vec3 marks(vec2 uv) {
  vec2 size = vec2(textureSize(uIds, 0));
  vec2 at = uv * size - 0.5; vec2 f = fract(at); ivec2 i = ivec2(floor(at)); ivec2 s = ivec2(size);
  vec3 m[4]; 
  for (int k = 0; k < 4; k++) {
    ivec2 q = i + ivec2(k & 1, k >> 1); q.x = (q.x + s.x) % s.x; q.y = clamp(q.y, 0, s.y - 1);
    int id = int(texelFetch(uIds, q, 0).r * 255.0 + 0.5);
    m[k] = vec3(texelFetch(uMarks, ivec2(id, 0), 0).rg, id == 0 ? 0.0 : 1.0);
  }
  return mix(mix(m[0], m[1], f.x), mix(m[2], m[3], f.x), f.y);
}
// one family of engraved lines: how much ink lies here, for lines this wide. Where they get too fine to see, their average
float ruled(float at, float wide) {
  float soft = fwidth(at);
  float line = 1.0 - smoothstep(wide * 0.5 - soft, wide * 0.5 + soft, abs(fract(at) - 0.5));
  return mix(line, wide, smoothstep(0.35, 0.8, soft));
}
void main() {
  vec3 N = normalize(n);
  vec3 col = texture(uEarth, vUv).rgb;
  vec3 m = marks(vUv);
  // a country that can't be played yet is plain paper, its mountains only just showing
  float shut = smoothstep(0.35, 0.65, m.b) * (1.0 - smoothstep(0.35, 0.65, m.r / max(m.b, 0.01)));
  float bare = dot(col, vec3(0.3, 0.55, 0.15));
  col = mix(col, mix(vec3(0.83, 0.82, 0.78), vec3(bare), 0.22), shut);
  float lum = dot(col, vec3(0.3, 0.55, 0.15));
  vec3 L = normalize(vec3(-0.48, 0.52, 0.72));
  float day = smoothstep(-0.25, 0.85, dot(N, L));
  // the shade of the ball itself is engraved as well: lines grow heavier towards its dark side
  float night = 1.0 - day;
  float dark = clamp((0.78 - lum) * 1.25 + night * 0.4, 0.0, 1.0);
  float row = vUv.y * uLines + dark * 1.1; // lines rise over the mountains
  float ink = ruled(row, smoothstep(0.2, 1.05, dark) * 0.5);
  ink = max(ink, ruled(vUv.x * uLines * 1.4 + vUv.y * uLines * 0.7, smoothstep(0.66, 1.0, dark) * 0.5) * smoothstep(0.66, 0.85, dark));
  vec3 paper = mix(col, col / max(lum, 0.2) * max(lum, 0.6), 0.35);
  vec3 earth = mix(paper, vec3(0.09, 0.2, 0.28), ink * mix(0.5, 0.2, shut));
  float glint = ruled(vUv.y * uLines, 0.1 + 0.26 * smoothstep(0.2, 0.46, lum));
  vec3 water = mix(col, vec3(0.62, 0.82, 0.8), glint * (0.06 + 0.13 * day));
  col = mix(water, earth, smoothstep(0.35, 0.65, m.b));
  // and an open one next to it has a clean edge
  float edge = m.b * smoothstep(0.1, 0.5, m.r) * smoothstep(0.9, 0.5, m.r);
  col = mix(col, vec3(0.1, 0.2, 0.28), edge * 0.75 * step(0.95, m.b));
  col = mix(col, min(col * 1.1 + 0.12, vec3(1.0)), m.g);
  col *= mix(vec3(0.8, 0.83, 0.86), vec3(1.07, 1.04, 1.0), day);
  float air = pow(1.0 - N.z, 3.0);
  col = mix(col, vec3(0.55, 0.82, 0.88) * (0.4 + 0.55 * day), air * 0.3);
  c = vec4(col, 1.0);
}`;

export type Earth = {
  codes: string[];
  /** Draws the globe with this turn. `lit` is how strongly each country glows, by code. */
  draw: (turn: number[], lit: Map<string, number>) => void;
  resize: (css: number) => void;
  /** The country at a longitude and latitude in radians, or null at sea. */
  at: (lon: number, lat: number) => string | null;
  end: () => void;
};

/** The globe, painted by the graphics chip: one ball, one painting, one small map of which country is where. */
export async function createEarth(canvas: HTMLCanvasElement, radius: number, open: string[], fine: boolean): Promise<Earth> {
  const renderer = new Renderer({ canvas, alpha: true, antialias: true, premultipliedAlpha: true, dpr: Math.min(devicePixelRatio || 1, 2), powerPreference: 'low-power' });
  const gl = renderer.gl;
  const two = gl as unknown as WebGL2RenderingContext;
  if (!renderer.isWebgl2) throw new Error('needs WebGL 2');
  const [painting, idMap, codes] = await Promise.all([picture(`${ART}/${fine ? 'earth' : 'earth-small'}.webp`), picture(`${ART}/${fine ? 'ids' : 'ids-small'}.webp`), fetch(`${ART}/ids.json`).then((r) => r.json() as Promise<string[]>)]);

  const [across, down] = [144, 72];
  const position = new Float32Array((across + 1) * (down + 1) * 3);
  const uv = new Float32Array((across + 1) * (down + 1) * 2);
  const index: number[] = [];
  for (let j = 0, k = 0; j <= down; j++)
    for (let i = 0; i <= across; i++, k++) {
      const [l, p] = [(i / across - 0.5) * 2 * Math.PI, (0.5 - j / down) * Math.PI];
      position.set([Math.cos(p) * Math.sin(l), Math.sin(p), Math.cos(p) * Math.cos(l)], k * 3);
      uv.set([i / across, j / down], k * 2);
      if (i < across && j < down) index.push(k, k + across + 1, k + 1, k + 1, k + across + 1, k + across + 2);
    }

  const state = new Uint8Array(256 * 4);
  codes.forEach((code, i) => open.includes(code) && (state[(i + 1) * 4] = 255));
  const marks = new Texture(gl, { image: state, width: 256, height: 1, generateMipmaps: false, minFilter: gl.NEAREST, magFilter: gl.NEAREST, flipY: false });
  const uTurn = { value: turnOf(0, 0) };
  const uR = { value: radius };
  const uLines = { value: 120 }; // from pole to pole
  const halo = new Mesh(gl, {
    geometry: new Geometry(gl, { position: { size: 2, data: new Float32Array([-1, -1, 3, -1, -1, 3]) } }),
    program: new Program(gl, {
      vertex: `#version 300 es\nin vec2 position; out vec2 p; void main() { p = position; gl_Position = vec4(position, 0.99, 1.0); }`,
      fragment: HALO,
      uniforms: { uR },
      depthTest: false,
      depthWrite: false,
      cullFace: false,
    }),
  });
  const ball = new Mesh(gl, {
    geometry: new Geometry(gl, { position: { size: 3, data: position }, uv: { size: 2, data: uv }, index: { data: new Uint16Array(index) } }),
    program: new Program(gl, {
      vertex: `#version 300 es
in vec3 position; in vec2 uv; uniform mat3 uTurn; uniform float uR; out vec2 vUv; out vec3 n;
void main() { vUv = uv; n = uTurn * position; gl_Position = vec4(n.xy * uR, -n.z * 0.5, 1.0); }`,
      fragment: EARTH,
      uniforms: {
        uR,
        uTurn,
        uLines,
        uMarks: { value: marks },
        uEarth: { value: new Texture(gl, { image: painting, flipY: false, wrapS: gl.REPEAT, anisotropy: 8, minFilter: gl.LINEAR_MIPMAP_LINEAR }) },
        uIds: { value: new Texture(gl, { image: idMap, format: two.RED, internalFormat: two.R8, unpackAlignment: 1, flipY: false, generateMipmaps: false, minFilter: gl.NEAREST, magFilter: gl.NEAREST }) },
      },
      cullFace: gl.BACK,
    }),
  });

  // one dot of the country map at a time, for taps
  const dot = document.createElement('canvas');
  dot.width = dot.height = 1;
  const pen = dot.getContext('2d', { willReadFrequently: true })!;
  return {
    codes,
    draw(turn, lit) {
      uTurn.value = turn;
      codes.forEach((code, i) => (state[(i + 1) * 4 + 1] = Math.round((lit.get(code) ?? 0) * 255)));
      marks.needsUpdate = true;
      renderer.render({ scene: halo, clear: true });
      renderer.render({ scene: ball, clear: false });
    },
    resize(css) {
      renderer.setSize(css, css);
      uLines.value = Math.round(css * radius * 0.5 * 0.92); // about three pixels apart on every screen
      canvas.style.width = canvas.style.height = ''; // the style sheet decides
    },
    at(lon, lat) {
      const x = Math.floor(((((lon / (2 * Math.PI) + 0.5) % 1) + 1) % 1) * idMap.width);
      const y = Math.min(idMap.height - 1, Math.floor((0.5 - lat / Math.PI) * idMap.height));
      pen.drawImage(idMap, x, y, 1, 1, 0, 0, 1, 1);
      return codes[pen.getImageData(0, 0, 1, 1).data[0] - 1] ?? null;
    },
    end: () => gl.getExtension('WEBGL_lose_context')?.loseContext(),
  };
}
