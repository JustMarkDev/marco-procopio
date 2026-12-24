export type GL = WebGL2RenderingContext;

const FULL = `#version 300 es
void main() {
  vec2 at = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(at * 2.0 - 1.0, 0.0, 1.0);
}
`;

export type Program = {
  use: () => void;
  set: (name: string, ...values: number[]) => void;
  list: (name: string, values: number[]) => void;
  turns: (name: string, values: number[]) => void;
  texture: (name: string, unit: number, texture: WebGLTexture | null) => void;
};

export async function createProgram(gl: GL, fragment: string, vertex = FULL): Promise<Program> {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    return shader;
  };
  const program = gl.createProgram();
  const shaders = [
    compile(gl.VERTEX_SHADER, vertex),
    compile(
      gl.FRAGMENT_SHADER,
      `#version 300 es\nprecision highp float;\nprecision highp sampler2D;\n${fragment}`,
    ),
  ];
  for (const shader of shaders) gl.attachShader(program, shader);
  gl.linkProgram(program);
  const parallel = gl.getExtension("KHR_parallel_shader_compile");
  while (parallel && !gl.getProgramParameter(program, parallel.COMPLETION_STATUS_KHR)) {
    if (gl.isContextLost()) break;
    await new Promise((done) => setTimeout(done, 12));
  }
  if (!gl.getProgramParameter(program, gl.LINK_STATUS))
    throw new Error(shaders.map((shader) => gl.getShaderInfoLog(shader)).join("\n"));

  const places = new Map<string, WebGLUniformLocation | null>();
  const place = (name: string) => {
    if (!places.has(name)) places.set(name, gl.getUniformLocation(program, name));
    return places.get(name)!;
  };
  return {
    use: () => gl.useProgram(program),
    set: (name, ...v) => {
      const at = place(name);
      if (v.length === 1) gl.uniform1f(at, v[0]!);
      else if (v.length === 2) gl.uniform2f(at, v[0]!, v[1]!);
      else if (v.length === 3) gl.uniform3f(at, v[0]!, v[1]!, v[2]!);
      else gl.uniform4f(at, v[0]!, v[1]!, v[2]!, v[3]!);
    },
    list: (name, values) => gl.uniform4fv(place(name), values),
    turns: (name, values) => gl.uniformMatrix3fv(place(name), false, values),
    texture: (name, unit, texture) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.uniform1i(place(name), unit);
    },
  };
}

export function createTexture(gl: GL, wrap: number = gl.CLAMP_TO_EDGE) {
  const texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
  return texture;
}

export type Target = {
  texture: WebGLTexture;
  buffer: WebGLFramebuffer;
  width: number;
  height: number;
};

export function createTarget(
  gl: GL,
  width: number,
  height: number,
  { exact = true, wrap }: { exact?: boolean; wrap?: number } = {},
): Target {
  const texture = createTexture(gl, wrap);
  gl.texStorage2D(gl.TEXTURE_2D, 1, exact ? gl.RGBA16F : gl.RGBA8, width, height);
  const buffer = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, buffer);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, texture, 0);
  gl.clearColor(0, 0, 0, 0);
  gl.clear(gl.COLOR_BUFFER_BIT);
  return { texture, buffer, width, height };
}

export function dropTarget(gl: GL, target: Target) {
  gl.deleteTexture(target.texture);
  gl.deleteFramebuffer(target.buffer);
}

export function drawTo(gl: GL, target: Target) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, target.buffer);
  gl.viewport(0, 0, target.width, target.height);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
}
