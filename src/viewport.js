// The visible canvas, not innerWidth/innerHeight, is the source of truth.
// iOS can report a transient window size when switching apps/tabs.
export function viewportSize(width, height, low = false) {
  if (!Number.isFinite(width) || !Number.isFinite(height) || width < 1 || height < 1) return null;
  const scale = Math.min(
    1,
    (low ? 840 : 1440) / Math.max(width, height),
    Math.sqrt((low ? 400000 : 1100000) / (width * height)),
  );
  return {
    aspect: width / height,
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

export function createViewportSync(canvas, renderer, camera, isHidden = () => false, turned = () => false) {
  let previous;
  return function sync(low = false) {
    if (isHidden()) return false;
    const rect = canvas.getBoundingClientRect();
    const next = turned() ? viewportSize(rect.height, rect.width, low) : viewportSize(rect.width, rect.height, low);
    if (!next) return false; // Never replace the last valid size with zero.
    if (!previous || previous.width !== next.width || previous.height !== next.height ||
        canvas.width !== next.width || canvas.height !== next.height) {
      renderer.setSize(next.width, next.height, false); // Do not resize the CSS viewport.
    }
    if (!previous || camera.aspect !== next.aspect) {
      camera.aspect = next.aspect;
      camera.updateProjectionMatrix();
    }
    previous = next;
    return true;
  };
}
