// Use a moving up vector so crossing either pole never flips the image.
export function orbitFrame(azimuth, polar) {
  const x = Math.sin(azimuth), z = Math.cos(azimuth);
  const a = Math.sin(polar), b = Math.cos(polar);
  return { radial:[a*x,b,a*z], up:[-b*x,a,-b*z] };
}

// Keep the camera outside the model at close range. Magnification changes
// the lens, so a pinch and the next wheel tick use exactly the same scale.
export function magnify(current, factor) {
  const next = current * factor;
  if (!Number.isFinite(next) || !(next > 0) || !Number.isFinite(Math.fround(next)) ||
      !Number.isFinite(Math.fround(1 / next))) return current;
  return next;
}
