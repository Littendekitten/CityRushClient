export default {
  id: "no-cam-stretch",
  name: "NoCamStretch",
  async init(api) {
    if (!api?.renderer || !api?.camera) throw new Error("NoCamStretch requires the CityRush v0.2 camera and renderer API.");
    const renderer = api.renderer;
    const camera = api.camera;
    const canvas = api.canvas || renderer.domElement;
    let raf = 0;
    let disposed = false;
    const measure = () => {
      raf = 0;
      if (disposed) return;
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width || window.innerWidth || 1));
      const height = Math.max(1, Math.round(rect.height || window.innerHeight || 1));
      const dpr = Math.max(1, Math.min(Number(window.devicePixelRatio) || 1, 2));
      renderer.setPixelRatio(dpr);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      canvas.style.width = "100%";
      canvas.style.height = "100%";
      canvas.style.display = "block";
    };
    const schedule = () => { if (!raf && !disposed) raf = requestAnimationFrame(measure); };
    const observer = typeof ResizeObserver === "function" ? new ResizeObserver(schedule) : null;
    observer?.observe(canvas);
    if (canvas.parentElement) observer?.observe(canvas.parentElement);
    window.addEventListener("resize", schedule, { passive: true });
    window.addEventListener("orientationchange", schedule, { passive: true });
    window.addEventListener("fullscreenchange", schedule);
    window.visualViewport?.addEventListener("resize", schedule, { passive: true });
    measure();
    requestAnimationFrame(schedule);
    api.noCamStretchEnabled = true;
    api.onModUnload?.(() => {
      disposed = true;
      if (raf) cancelAnimationFrame(raf);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("orientationchange", schedule);
      window.removeEventListener("fullscreenchange", schedule);
      window.visualViewport?.removeEventListener("resize", schedule);
      api.noCamStretchEnabled = false;
    });
  }
};
