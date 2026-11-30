const knownMods = {
  "better-translations":"./mods/better-translations.js", "better-view":"./mods/better-view.js",
  "ctrl-shift-lock":"./mods/ctrl-shift-lock.js", "better-cursor-capture":"./mods/better-cursor-capture.js",
  "cursor-capture":"./mods/cursor-capture.js", "better-esc":"./mods/better-esc.js",
  "unquieted":"./mods/unquieted.js", "better-graphics":"./mods/better-graphics.js",
  "character-mod":"./mods/character-mod.js", "better-maps":"./mods/better-maps.js",
  "better-animations":"./mods/better-animations.js", "better-hud":"./mods/better-hud.js",
  "more-cut-scenes":"./mods/more-cut-scenes.js", "more-sfx":"./mods/more-sfx.js",
  "world-slicer":"./mods/world-slicer.js", "better-slices":"./mods/better-slices.js",
  "frames-unlocker":"./mods/frames-unlocker.js", "no-cam-stretch":"./mods/no-cam-stretch.js"
};
const dependencies={"better-esc":["cursor-capture"],"better-slices":["world-slicer"],"better-maps":["world-slicer"],"character-mod":["better-graphics"]};
const order=["better-graphics","world-slicer","cursor-capture","better-translations","better-view","ctrl-shift-lock","better-cursor-capture","better-esc","unquieted","character-mod","better-maps","better-animations","better-hud","more-cut-scenes","more-sfx","better-slices","frames-unlocker","no-cam-stretch","online-play"];
export async function loadMangoMods(api, requestedMods=[], installedMods=[]) {
  if(!api) throw new Error("CityRushAPI is unavailable.");
  api.instance="mangomod"; api.loadedMods ||= []; api.modErrors ||= [];
  const requested=[...new Set(requestedMods)].filter(id=>knownMods[id] || (id==="online-play" && api.version==="0.2-online"));
  const installed=new Set(installedMods);
  if(api.version==="0.2-online") { requested.push("online-play"); installed.add("online-play"); }
  const selected=new Set(requested), invalid=new Set();
  for(const id of requested){
    if(!installed.has(id)){invalid.add(id);const message=`${id} is not downloaded to this instance.`;api.modErrors.push({id,message});console.warn(`[MangoMod] ${message}`);continue;}
    const missing=(dependencies[id]||[]).filter(dep=>!selected.has(dep)||!installed.has(dep));
    if(missing.length){invalid.add(id);const message=`${id} requires ${missing.join(", ")}; skipped.`;api.modErrors.push({id,message});console.warn(`[MangoMod] ${message}`);}
  }
  for(const id of order){if(!selected.has(id)||invalid.has(id))continue;try{
    const url=knownMods[id] || "./mods/online-play.js";const module=await import(url);
    if(!module.default||typeof module.default.init!=="function")throw new Error("Mod must export default { init(api) }.");
    await module.default.init(api);api.loadedMods.push(id);console.info(`[MangoMod] Loaded ${id}`);
  }catch(error){api.modErrors.push({id,message:error?.message||String(error)});console.error(`[MangoMod] Could not load ${id}`,error);}}
  console.info("[MangoMod] Loaded mods:",api.loadedMods);return api.loadedMods;
}
