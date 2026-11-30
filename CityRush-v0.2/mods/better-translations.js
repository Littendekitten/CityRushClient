const EXACT = new Map([
  ["RAKET", "ROCKET"], ["SPRING", "JUMP"], ["PRAAT", "TALK"], ["AUTO", "CAR"], ["ACHTER", "LOOK BACK"],
  ["Klik om te starten", "Click to start"], ["Klik om opnieuw te spelen", "Click to play again"],
  ["Druk op E (of PRAAT) om te praten", "Press E (or TALK) to talk"], ["Druk op E om het gebouw in te gaan", "Press E to enter the building"],
  ["Je bent binnen! Praat met de baas (E).", "You're inside! Talk to the boss (E)."],
  ["E = naar buiten", "E = leave the building"], ["E = praten met de baas", "E = talk to the boss"],
  ["Dit is het verkeerde gebouw! Zoek de gouden deur met de lichtpilaar.", "This is the wrong building! Find the golden door with the light pillar."],
  ["Hallo! Kom later nog eens langs.", "Hello! Come back later."], ["Bedankt! Alles klopt. Loop naar de deur en druk op E om naar buiten te gaan, dan krijg je je geld.", "Thanks! Everything checks out. Go to the door and press E to leave, then you'll get your money."],
  ["Te laat! Missie mislukt.", "Too late! Mission failed."], ["AANGEREDEN!", "HIT BY A CAR!"], ["ZIEKENHUIS  -€1.000", "HOSPITAL  -€1,000"],
  ["Je wilt naar de maan, maar een raket kost €100.000. Praat met mensen met een gele ! boven hun hoofd, doe hun missies (ongeveer 10, soms in gebouwen met een gouden deur: druk op E) en verdien het geld. Ontwijk onderweg het verkeer.", "You want to reach the moon, but a rocket costs €100,000. Talk to people with a yellow ! above their heads, complete their missions, earn money, and avoid traffic."],
]);
const PARTS = [["lopen", "walk"], ["sleep = kijken", "drag = look"], ["muis slepen = kijken", "drag the mouse = look"], ["Shift = rennen", "Shift = sprint"], ["Spatie = springen", "Space = jump"], ["E = praten", "E = talk"], ["Telefoon", "Mobile"], ["linkerhelft slepen = lopen", "drag left half = move"], ["rechterhelft slepen = kijken", "drag right half = look"], ["Beste score:", "Best score:"], ["Missie ", "Mission "]];
function translateText(value) { let out = value; if (EXACT.has(out.trim())) { const replacement = EXACT.get(out.trim()); return out.replace(out.trim(), replacement); } for (const [a,b] of PARTS) out = out.split(a).join(b); return out; }
function translateNode(node) { if (node.nodeType === Node.TEXT_NODE) { const next = translateText(node.nodeValue || ""); if (next !== node.nodeValue) node.nodeValue = next; } else if (node.nodeType === Node.ELEMENT_NODE && !node.matches("script,style,textarea,input")) { if (node.id === "tip") node.textContent = "WASD = move · drag = look · Shift = sprint · Space = jump · E = talk"; if (node.tagName === "BUTTON" || node.tagName === "P" || node.tagName === "DIV" || node.tagName === "SPAN") { for (const child of node.childNodes) translateNode(child); } } }
export default {
  id: "better-translations", name: "BetterTranslations", description: "Keeps Dutch interface and mission text readable in English.",
  init(api) {
    document.documentElement.lang = "en";
    const scan = root => { if (!root) return; translateNode(root); if (root.querySelectorAll) root.querySelectorAll("body *").forEach(el => { for (const child of el.childNodes) if (child.nodeType === Node.TEXT_NODE) translateNode(child); }); };
    scan(document.body);
    const observer = new MutationObserver(records => records.forEach(record => { if (record.type === "characterData") translateNode(record.target); else record.addedNodes.forEach(scan); }));
    if (document.body) observer.observe(document.body, {subtree:true,childList:true,characterData:true});
    api.translationsEnabled = true;
    api.onModUnload(() => { observer.disconnect(); api.translationsEnabled = false; });
  }
};
