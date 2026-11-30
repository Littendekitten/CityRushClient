export default {
  id: "better-graphics",
  name: "BetterGraphics",
  description: "Enhanced renderer settings and architectural detail mixins.",
  init(api) {
    if (!api.betterGraphicsEnabled) api.setBetterGraphics(true);
    api.onModUnload(() => { if (api.betterGraphicsEnabled) api.setBetterGraphics(false); });
  }
};
