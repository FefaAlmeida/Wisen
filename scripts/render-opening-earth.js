import { readFile, writeFile } from "node:fs/promises";
import { chromium } from "playwright";

const asset = (filename) => new URL(`../frontend/public/${filename}`, import.meta.url);
const map = await readFile(asset("landing-mapa-terra.webp"));
const browser = await chromium.launch({ args: ["--enable-unsafe-swiftshader"] });

try {
  const page = await browser.newPage();
  const clips = await page.evaluate(
    async (source) => {
      const size = 480;
      const duration = 2440;
      const canvas = document.createElement("canvas");
      const surface = document.createElement("canvas");
      canvas.width = canvas.height = surface.width = surface.height = size;
      const ctx = canvas.getContext("2d");
      const gl = surface.getContext("webgl", { antialias: false, preserveDrawingBuffer: true });
      const program = gl.createProgram();
      const shaders = [
        [
          gl.VERTEX_SHADER,
          `
        attribute vec2 position;
        varying vec2 screen;
        void main() {
          screen = position;
          gl_Position = vec4(position, 0.0, 1.0);
        }
      `,
        ],
        [
          gl.FRAGMENT_SHADER,
          `
        precision highp float;
        varying vec2 screen;
        uniform sampler2D earth;
        uniform float spin;
        const float pi = 3.14159265;
        const vec3 eye = vec3(0.0, 0.0, 3.2);
        void main() {
          vec3 ray = normalize(vec3(screen * 1.15, -3.2));
          float b = dot(ray, eye);
          float d = b * b - dot(eye, eye) + 1.0;
          if (d < 0.0) {
            float atmosphere = exp(24.0 * d) * 0.22;
            gl_FragColor = vec4(vec3(0.08, 0.32, 0.68) * atmosphere, 1.0);
            return;
          }

          vec3 normal = eye + ray * (-b - sqrt(d));
          vec3 view = normalize(eye - normal);
          // Tilt the planetary axis in the image plane and toward the camera.
          vec3 pole = normalize(vec3(0.26, 0.95, 0.16));
          vec3 east = normalize(vec3(pole.y, -pole.x, 0.0));
          vec3 meridian = cross(east, pole);
          float lat = asin(clamp(dot(normal, pole), -1.0, 1.0));
          float lon = atan(dot(normal, east), dot(normal, meridian)) + spin;
          vec3 albedo = texture2D(earth, vec2(fract(0.5 + lon / (2.0 * pi)), 0.5 - lat / pi)).rgb;
          vec3 light = normalize(vec3(-0.69, 0.42, 0.58));
          float diffuse = max(0.0, dot(normal, light));
          float limb = pow(1.0 - max(0.0, dot(normal, view)), 2.4);
          float specular = pow(max(0.0, dot(reflect(-light, normal), view)), 48.0);
          float ocean = smoothstep(0.04, 0.2, albedo.b - albedo.r);
          vec3 color = albedo * (0.15 + 1.12 * diffuse);
          color += vec3(0.21, 0.47, 0.86) * limb * (0.12 + 0.38 * diffuse);
          color += vec3(0.49, 0.65, 0.87) * 0.28 * specular * ocean;
          gl_FragColor = vec4(color, 1.0);
        }
      `,
        ],
      ];
      for (const [type, code] of shaders) {
        const shader = gl.createShader(type);
        gl.shaderSource(shader, code);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          throw new Error(gl.getShaderInfoLog(shader));
        }
        gl.attachShader(program, shader);
      }
      gl.linkProgram(program);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program));
      }
      gl.useProgram(program);
      gl.viewport(0, 0, size, size);
      const buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const position = gl.getAttribLocation(program, "position");
      gl.enableVertexAttribArray(position);
      gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

      // Surface and clouds from NASA Earth Observatory's Blue Marble map.
      const image = new Image();
      image.src = source;
      await image.decode();
      const texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const spinLocation = gl.getUniformLocation(program, "spin");

      const radians = Math.PI / 180;
      const normalize = (vector) => vector.map((value) => value / Math.hypot(...vector));
      const pole = normalize([0.26, 0.95, 0.16]);
      const east = normalize([pole[1], -pole[0], 0]);
      const meridian = [
        east[1] * pole[2],
        -east[0] * pole[2],
        east[0] * pole[1] - east[1] * pole[0],
      ];
      const cities = [
        [-23.55, -46.63],
        [-3.12, -60.02],
        [-8.05, -34.88],
        [14.69, -17.45],
        [38.72, -9.14],
        [51.51, -0.13],
        [30.04, 31.24],
        [-1.29, 36.82],
        [-33.92, 18.42],
        [25.2, 55.27],
        [19.08, 72.88],
        [1.35, 103.82],
        [35.68, 139.69],
      ];
      const routes = [
        [0, 1],
        [0, 2],
        [2, 3],
        [3, 4],
        [4, 5],
        [5, 6],
        [6, 7],
        [3, 8],
        [6, 9],
        [9, 10],
        [10, 11],
        [11, 12],
      ];

      function project([lat, lon], spin, height = 0) {
        const latitude = lat * radians;
        const longitude = lon * radians - spin;
        const north = Math.sin(latitude);
        const along = Math.cos(latitude) * Math.cos(longitude);
        const across = Math.cos(latitude) * Math.sin(longitude);
        const xyz = pole.map((axis, i) => axis * north + meridian[i] * along + east[i] * across);
        const [x, y, z] = xyz.map((value) => value * (1 + height));
        if (3.2 * xyz[2] <= 1) return null;
        const zoom = ((size / 2) * 3.2) / (1.15 * (3.2 - z));
        return [size / 2 + zoom * x, size / 2 - zoom * y];
      }

      function draw(elapsed) {
        const spin = (-73 + (164 * elapsed) / duration) * radians;
        gl.uniform1f(spinLocation, spin);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        ctx.drawImage(surface, 0, 0);
        ctx.lineWidth = 1.25;
        ctx.strokeStyle = "#edbd69";
        ctx.fillStyle = "#ffe6af";
        ctx.shadowColor = "#f5ae54";
        ctx.shadowBlur = 7;

        routes.forEach(([from, to], index) => {
          const progress = Math.min(1, (elapsed - 140 - index * 136) / 390);
          if (progress <= 0) return;
          const [lat, lon] = cities[from];
          const [endLat, endLon] = cities[to];
          ctx.beginPath();
          let visible = false;
          for (let step = 0; step <= 28; step++) {
            const part = (progress * step) / 28;
            const position = project(
              [lat + (endLat - lat) * part, lon + (endLon - lon) * part],
              spin,
              0.05 * Math.sin(Math.PI * part),
            );
            if (position) {
              if (visible) ctx.lineTo(...position);
              else ctx.moveTo(...position);
            }
            visible = Boolean(position);
          }
          ctx.stroke();
        });

        cities.forEach((city, index) => {
          const progress = Math.min(1, (elapsed - 110 - index * 132) / 200);
          const position = project(city, spin);
          if (!position || progress <= 0) return;
          ctx.beginPath();
          ctx.arc(...position, 2.1 * progress, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.shadowBlur = 0;
      }

      const recordings = [
        ["mp4", "video/mp4;codecs=avc1.42001f"],
        ["webm", "video/webm;codecs=vp9"],
      ].map(([extension, mimeType]) => {
        const stream = canvas.captureStream(30);
        const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 850000 });
        const chunks = [];
        recorder.ondataavailable = (event) => chunks.push(event.data);
        const finished = new Promise((resolve, reject) => {
          recorder.onstop = resolve;
          recorder.onerror = reject;
        });
        recorder.start();
        return { extension, mimeType, stream, recorder, chunks, finished };
      });
      draw(0);
      const start = performance.now();
      await new Promise((resolve) => {
        function frame(now) {
          const elapsed = Math.min(duration, now - start);
          draw(elapsed);
          if (elapsed < duration) requestAnimationFrame(frame);
          else resolve();
        }
        requestAnimationFrame(frame);
      });

      return await Promise.all(
        recordings.map(async ({ extension, mimeType, stream, recorder, chunks, finished }) => {
          recorder.stop();
          await finished;
          for (const track of stream.getTracks()) track.stop();
          const blob = new Blob(chunks, { type: mimeType });
          const encoded = new Uint8Array(await blob.arrayBuffer());
          return [extension, Array.from(encoded)];
        }),
      );
    },
    `data:image/webp;base64,${map.toString("base64")}`,
  );

  for (const [extension, bytes] of clips) {
    await writeFile(asset(`abertura-wisen/terra-3d.${extension}`), new Uint8Array(bytes));
  }
} finally {
  await browser.close();
}
