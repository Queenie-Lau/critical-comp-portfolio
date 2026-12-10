import * as THREE from "three";

const STOPS: [number, number, number][] = [[10, 42, 90], [91, 151, 196], [243, 240, 226]];
export function cyanotypeTexture(url: string, tint = true, maxSize = 900): Promise<{ tex: THREE.CanvasTexture; aspect: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxSize / Math.max(img.width, img.height));
      const w = Math.round(img.width * s), h = Math.round(img.height * s);
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d")!; g.drawImage(img, 0, 0, w, h);
      if (tint) {
        const d = g.getImageData(0, 0, w, h), px = d.data;
        for (let i = 0; i < px.length; i += 4) {
          let l = (0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2]) / 255;
          l = Math.min(1, Math.max(0, (l - 0.08) * 1.25));              // a touch of contrast, like an exposure
          const t = l * 2, a = t < 1 ? 0 : 1, f = t - a, A = STOPS[a], B = STOPS[a + 1];
          px[i] = A[0] + (B[0] - A[0]) * f; px[i + 1] = A[1] + (B[1] - A[1]) * f; px[i + 2] = A[2] + (B[2] - A[2]) * f;
        }
        g.putImageData(d, 0, 0);
      }
      const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;
      resolve({ tex, aspect: w / h });
    };
    img.onerror = reject;
    img.src = url;
  });
}