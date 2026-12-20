/** Ruido fractal en un canvas. Suaviza capas de ruido a distinta escala; no necesita archivos. */
export function noiseCanvas(size: number, octaves: number, min: number, max: number, tint = [1, 1, 1]): HTMLCanvasElement {
  let seed = 7;
  const random = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const out = document.createElement('canvas');
  out.width = out.height = size;
  const g = out.getContext('2d')!;
  const mid = (min + max) / 2;
  g.fillStyle = `rgb(${tint.map((t) => mid * t).join()})`;
  g.fillRect(0, 0, size, size);
  for (let o = 0; o < octaves; o++) {
    const cells = 4 * 2 ** o;
    const layer = document.createElement('canvas');
    layer.width = layer.height = cells;
    const lg = layer.getContext('2d')!;
    const data = lg.createImageData(cells, cells);
    for (let i = 0; i < data.data.length; i += 4) {
      const v = min + random() * (max - min);
      for (let c = 0; c < 3; c++) data.data[i + c] = v * tint[c];
      data.data[i + 3] = 255;
    }
    lg.putImageData(data, 0, 0);
    g.globalAlpha = 0.5 * 0.82 ** o;
    g.imageSmoothingQuality = 'high';
    g.drawImage(layer, 0, 0, size, size);
  }
  g.globalAlpha = 1;
  return out;
}
