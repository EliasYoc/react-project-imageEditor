/** Un contexto de WebGL 1 o 2: estas ayudas sirven para los dos. */
export type AnyWebGl = WebGLRenderingContext | WebGL2RenderingContext;

const startShader = (gl: AnyWebGl, type: GLenum, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  return shader;
};

/**
 * Empieza a compilar los dos shaders y a enlazarlos en un programa, sin
 * esperar: el navegador lo hace aparte. Devuelve cómo obtener el programa, que
 * espera si aún no está. null si algo falla (el error sale en la consola):
 * quien lo llama sigue sin WebGL.
 */
export const startProgram = (
  gl: AnyWebGl,
  vertexSource: string,
  fragmentSource: string
) => {
  const shaders = [
    startShader(gl, gl.VERTEX_SHADER, vertexSource),
    startShader(gl, gl.FRAGMENT_SHADER, fragmentSource),
  ].filter((shader) => shader !== null);
  const program = gl.createProgram();
  for (const shader of shaders) gl.attachShader(program, shader);
  gl.linkProgram(program);
  return () => {
    if (gl.getProgramParameter(program, gl.LINK_STATUS)) return program;
    // Un shader que no compila es un error del código: que se vea.
    for (const shader of shaders) {
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        console.error(gl.getShaderInfoLog(shader));
      }
    }
    console.error(gl.getProgramInfoLog(program));
    return null;
  };
};

/** Compila los dos shaders y espera al programa (ver `startProgram`). */
export const createProgram = (
  gl: AnyWebGl,
  vertexSource: string,
  fragmentSource: string
) => startProgram(gl, vertexSource, fragmentSource)();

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
