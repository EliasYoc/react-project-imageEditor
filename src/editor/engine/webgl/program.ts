/** Un contexto de WebGL 1 o 2: estas ayudas sirven para los dos. */
export type AnyWebGl = WebGLRenderingContext | WebGL2RenderingContext;

const compileShader = (gl: AnyWebGl, type: GLenum, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  // Un shader que no compila es un error del código: que se vea.
  console.error(gl.getShaderInfoLog(shader));
  return null;
};

/**
 * Compila los dos shaders y los enlaza en un programa. null si algo falla
 * (el error sale en la consola): quien lo llama sigue sin WebGL.
 */
export const createProgram = (
  gl: AnyWebGl,
  vertexSource: string,
  fragmentSource: string
) => {
  const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexSource);
  const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
  console.error(gl.getProgramInfoLog(program));
  return null;
};

/**
 * Un solo triángulo que cubre todo lo que se pinta (más barato que dos), en
 * el atributo `location` del vertex shader.
 */
export const bindFullScreenTriangle = (gl: AnyWebGl, location: number) => {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW
  );
  gl.enableVertexAttribArray(location);
  gl.vertexAttribPointer(location, 2, gl.FLOAT, false, 0, 0);
};
