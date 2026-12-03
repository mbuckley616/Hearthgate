// A canvas that draws nothing, for views built in Node that paint their textures on a 2D canvas.
const blank: unknown = new Proxy(function () {}, {
  get: (_t, k) => (k === 'measureText' ? () => ({ width: 10 }) : k === 'getImageData' || k === 'createImageData' ? () => ({ data: new Uint8ClampedArray(4 * 64 * 64) }) : blank),
  apply: () => blank,
  set: () => true,
});
const g = globalThis as Record<string, unknown>;
g.document ??= { createElement: () => ({ width: 64, height: 64, getContext: () => blank, style: {} }), addEventListener: () => {} };
