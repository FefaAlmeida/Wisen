export const earthSize = 440;
export const earthMap = "/landing-mapa-terra.webp";
const turn = 2 * Math.PI;
const degrees = Math.PI / 180;
const cameraLatitude = -5 * degrees;
const sinLatitude = Math.sin(cameraLatitude);
const cosLatitude = Math.cos(cameraLatitude);
const points = {
  manaus: [-3, -60],
  saoPaulo: [-23.6, -46.6],
  recife: [-8, -34.9],
  dakar: [14.7, -17.4],
  lisbon: [38.7, -9.1],
  bogota: [4.7, -74.1],
  accra: [5.6, -0.2],
  luanda: [-8.8, 13.2],
  buenosAires: [-34.6, -58.4],
  newYork: [40.7, -74],
  london: [51.5, -0.1],
  cairo: [30, 31.2],
  nairobi: [-1.3, 36.8],
  capeTown: [-33.9, 18.4],
  dubai: [25.2, 55.3],
  mumbai: [19.1, 72.9],
  singapore: [1.3, 103.8],
  seoul: [37.6, 127],
  tokyo: [35.7, 139.7],
  sydney: [-33.9, 151.2],
  auckland: [-36.9, 174.8],
  vancouver: [49.3, -123.1],
  mexicoCity: [19.4, -99.1],
  lima: [-12, -77],
};
const pointNames = Object.keys(points);
const routes = [
  ["manaus", "saoPaulo", 2],
  ["saoPaulo", "recife", 2],
  ["recife", "dakar", 5],
  ["dakar", "lisbon", 2],
  ["bogota", "manaus", 3],
  ["accra", "luanda", 2],
  ["saoPaulo", "buenosAires", 1],
  ["newYork", "lisbon", 6],
  ["london", "cairo", 3],
  ["cairo", "nairobi", 2],
  ["luanda", "capeTown", 2],
  ["dubai", "mumbai", 3],
  ["mumbai", "singapore", 4],
  ["singapore", "seoul", 3],
  ["seoul", "tokyo", 2],
  ["singapore", "sydney", 4],
  ["sydney", "auckland", 2],
  ["vancouver", "mexicoCity", 3],
  ["mexicoCity", "bogota", 2],
  ["bogota", "lima", 3],
];

function project(latitude, longitude, rotation, size, radius) {
  const delta = longitude * degrees - rotation;
  const north = Math.sin(latitude * degrees);
  const parallel = Math.cos(latitude * degrees);
  const forward = parallel * Math.cos(delta);

  return {
    x: size / 2 + radius * parallel * Math.sin(delta),
    y: size / 2 - radius * (north * cosLatitude - forward * sinLatitude),
    depth: north * sinLatitude + forward * cosLatitude,
  };
}

function drawConnections(context, rotation, elapsed, size, radius, pointInterval, lineDuration) {
  const progress = (delay, duration) => Math.max(0, Math.min(1, (elapsed - delay) / duration));

  context.strokeStyle = "#e9be75";
  context.fillStyle = "#ffdf9b";
  context.lineWidth = 0.85;
  context.lineCap = "round";
  context.shadowColor = "#fac775";

  for (const [from, to, bend] of routes) {
    const delay = Math.max(pointNames.indexOf(from), pointNames.indexOf(to)) * pointInterval;
    const amount = progress(delay + lineDuration * 0.2, lineDuration);
    if (amount === 0) continue;

    const [startLat, startLon] = points[from];
    const [endLat, endLon] = points[to];
    const longitudeChange = ((endLon - startLon + 540) % 360) - 180;
    let previousDepth = 0;
    let maxDepth = 0;
    context.beginPath();

    for (let step = 0; step <= 24; step++) {
      const part = (step / 24) * amount;
      const latitude = startLat + (endLat - startLat) * part + bend * Math.sin(Math.PI * part);
      const longitude = startLon + longitudeChange * part;
      const point = project(latitude, longitude, rotation, size, radius);

      if (point.depth > 0) {
        if (previousDepth > 0) context.lineTo(point.x, point.y);
        else context.moveTo(point.x, point.y);
        maxDepth = Math.max(maxDepth, point.depth);
      }
      previousDepth = point.depth;
    }
    if (maxDepth === 0) continue;
    context.globalAlpha = 0.52 * Math.min(1, maxDepth * 2.4);
    context.stroke();
  }

  context.shadowBlur = 3;
  pointNames.forEach((name, index) => {
    const [latitude, longitude] = points[name];
    const point = project(latitude, longitude, rotation, size, radius);
    if (point.depth <= 0) return;

    const amount =
      progress(index * pointInterval, lineDuration * 0.65) * Math.min(1, point.depth * 4);
    if (!amount) return;

    context.globalAlpha = amount;
    context.beginPath();
    context.arc(point.x, point.y, name === "manaus" || name === "saoPaulo" ? 2.1 : 1.55, 0, turn);
    context.fill();
  });
  context.globalAlpha = 1;
  context.shadowBlur = 0;
}

export function createEarthRenderer(
  context,
  image,
  {
    rotationPeriod = 42000,
    startLongitude = -45,
    connectionDelay = 1500,
    pointInterval = 320,
    lineDuration = 1000,
  } = {},
) {
  const size = context.canvas.width;
  const radius = size / 2 - 2;
  const texture = document.createElement("canvas");
  texture.width = image.naturalWidth;
  texture.height = image.naturalHeight;
  const mapContext = texture.getContext("2d");
  mapContext.drawImage(image, 0, 0);

  const { width, height } = texture;
  const map = mapContext.getImageData(0, 0, width, height).data;
  const frame = context.createImageData(size, size);
  const { data } = frame;
  const longitude = new Float32Array(size * size);
  const rowOffset = new Uint32Array(size * size);
  const light = new Float32Array(size * size);
  const atmosphere = new Float32Array(size * size);

  // The camera and light stay fixed, so each frame only shifts the sampled longitudes.
  for (let row = 0; row < size; row++) {
    const y = (size / 2 - row - 0.5) / radius;
    for (let column = 0; column < size; column++) {
      const x = (column + 0.5 - size / 2) / radius;
      const distanceSquared = x * x + y * y;
      if (distanceSquared >= 1) continue;

      const index = row * size + column;
      const z = Math.sqrt(1 - distanceSquared);
      const north = Math.max(-1, Math.min(1, y * cosLatitude + z * sinLatitude));
      const latitude = 0.5 - Math.asin(north) / Math.PI;
      const forward = z * cosLatitude - y * sinLatitude;
      longitude[index] = (0.5 + Math.atan2(x, forward) / turn) * width;
      rowOffset[index] = Math.min(height - 1, Math.floor(latitude * height)) * width;
      const sunlight = Math.max(0, -0.44 * x + 0.5 * y + 0.76 * z);
      light[index] = 0.36 + 0.82 * sunlight;
      atmosphere[index] = (1 - z) ** 3 * (0.18 + 0.72 * sunlight);
      data[index * 4 + 3] = 255 * Math.min(1, (1 - Math.sqrt(distanceSquared)) * radius);
    }
  }

  return (elapsed) => {
    const rotation =
      startLongitude * degrees + turn * ((elapsed % rotationPeriod) / rotationPeriod);
    const shift = width * (1 + rotation / turn);
    for (let index = 0; index < longitude.length; index++) {
      const pixel = index * 4;
      if (!data[pixel + 3]) continue;

      const column = Math.floor(longitude[index] + shift) % width;
      const source = (rowOffset[index] + column) * 4;
      const shade = light[index];
      const glow = atmosphere[index];
      data[pixel] = map[source] * shade + 29 * glow;
      data[pixel + 1] = map[source + 1] * shade + 74 * glow;
      data[pixel + 2] = map[source + 2] * shade + 142 * glow;
    }

    context.putImageData(frame, 0, 0);
    if (elapsed >= connectionDelay) {
      drawConnections(
        context,
        rotation,
        elapsed - connectionDelay,
        size,
        radius,
        pointInterval,
        lineDuration,
      );
    }
  };
}
