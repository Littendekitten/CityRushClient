const knownMods = { "no-cam-stretch": "./mods/no-cam-stretch.js" };
export async function loadMangoMods(api, requestedMods = [], installedMods = []) {
  if (!api) throw new Error("CityRush v0.2 runtime API is unavailable.");
  api.loadedMods ||= []; api.modErrors ||= [];
  const installed = new Set(installedMods);
  for (const id of [...new Set(requestedMods)]) {
    if (!knownMods[id]) continue;
    if (!installed.has(id)) { api.modErrors.push({id,message:"Mod is not downloaded."}); continue; }
    try {
      const module = await import(knownMods[id]);
      if (!module.default || typeof module.default.init !== "function") throw new Error("Invalid mod entry point.");
      await module.default.init(api);
      api.loadedMods.push(id);
      console.info(`[MangoMod v0.2] Applied ${id}`);
    } catch (error) {
      api.modErrors.push({id,message:error?.message || String(error)});
      console.error(`[MangoMod v0.2] Could not load ${id}`, error);
    }
  }
  return api.loadedMods;
}
