const knownMods = {
  "better-translations": "./mods/better-translations.js",
  "better-view": "./mods/better-view.js",
  "ctrl-shift-lock": "./mods/ctrl-shift-lock.js",
  "better-cursor-capture": "./mods/better-cursor-capture.js",
  "cursor-capture": "./mods/cursor-capture.js",
  "better-esc": "./mods/better-esc.js",
  "unquieted": "./mods/unquieted.js",
  "better-graphics": "./mods/better-graphics.js",
  "character-mod": "./mods/character-mod.js",
  "better-maps": "./mods/better-maps.js",
  "better-animations": "./mods/better-animations.js",
  "better-hud": "./mods/better-hud.js",
  "more-cut-scenes": "./mods/more-cut-scenes.js",
  "more-sfx": "./mods/more-sfx.js",
  "world-slicer": "./mods/world-slicer.js",
  "better-slices": "./mods/better-slices.js",
  "frames-unlocker": "./mods/frames-unlocker.js"
};
const dependencies = {
  "better-esc": ["cursor-capture"],
  "better-slices": ["world-slicer"],
  "better-maps": ["world-slicer"],
  "character-mod": ["better-graphics"]
};
const order = [
  "better-graphics", "world-slicer", "cursor-capture",
  "better-translations", "better-view", "ctrl-shift-lock", "better-cursor-capture", "better-esc",
  "unquieted", "character-mod", "better-maps", "better-animations", "better-hud", "more-cut-scenes", "more-sfx",
  "better-slices", "frames-unlocker"
];
export async function loadMangoMods(api, requestedMods = [], installedMods = []) {
  if (!api) throw new Error("CityRushAPI is not available.");
  api.instance = "mangomod";
  api.modErrors ||= []; api.loadedMods ||= [];
  const requested = [...new Set(requestedMods)].filter(id => knownMods[id]);
  // Old launch links without `installed=` keep their prior behavior.
  const installed = new Set(installedMods.length ? installedMods : requested);
  const selected = new Set(requested), invalid = new Set();
  for (const id of requested) {
    if (!installed.has(id)) {
      invalid.add(id);
      const message = `${id} has not been downloaded in the Mod Library.`;
      api.modErrors.push({id,message}); console.warn(`[MangoMod] ${message}`); continue;
    }
    const missing = (dependencies[id] || []).filter(dep => !selected.has(dep) || !installed.has(dep));
    if (missing.length) {
      invalid.add(id);
      const message = `${id} requires ${missing.join(", ")}; mixin skipped.`;
      api.modErrors.push({id,message}); console.warn(`[MangoMod] ${message}`);
    }
  }
  for (const id of order) {
    if (!selected.has(id) || invalid.has(id)) continue;
    try {
      const module = await import(knownMods[id]);
      const mod = module.default;
      if (!mod || typeof mod.init !== "function") throw new Error("Mod must export default { init(api) }.");
      await mod.init(api);
      api.loadedMods.push(mod.id || id);
      console.info(`[MangoMod] Applied runtime mixin: ${mod.name || id}`);
    } catch (error) {
      console.error(`[MangoMod] Could not apply ${id}`, error);
      api.modErrors.push({id,message:error?.message || String(error)});
    }
  }
  console.info("[MangoMod] Applied runtime mixins:", api.loadedMods);
  return api.loadedMods;
}
