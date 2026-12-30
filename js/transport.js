// Transport : combien de wagons, camions ou drones pour tenir un débit malgré la durée du trajet ?
const VEHICLES = {
  train: { slots: 32, fluid: 2400, kmh: 90, road: 1.25, stop: .4513 * 2 }, // quai bloqué 27,08 s à chaque arrêt
  truck: { slots: 48, kmh: 55, road: 1.35, stop: 48 / 120 * 2 },          // gare routière : 120 piles/min
  tractor: { slots: 25, kmh: 42, road: 1.35, stop: 25 / 120 * 2 },
  drone: { slots: 9, kmh: 250, road: 1, stop: 105 / 60 },
};
const DOCK = .4513;
const estimate = (v, meters) => { const x = VEHICLES[v]; return 2 * meters * x.road / (x.kmh * 1000 / 60) + x.stop; };
const loadOf = (v, item) => ITEMS[item][1] ? VEHICLES[v].fluid || 0 : VEHICLES[v].slots * ITEMS[item][4];

// rt : aller-retour complet en minutes. line : débit d'un convoyeur ou d'un tuyau. maxW : wagons par train.
function haul(v, { item, rate, rt, line, maxW = 8 }) {
  const cap = loadOf(v, item); if (!cap) return null;
  const moving = rate * rt; // ce qui est en route pendant un aller-retour
  if (v === 'train') {
    for (let trains = 1; trains < 60; trains++) {
      const free = rt - trains * DOCK; if (free <= 0) return null;
      const byLoad = Math.ceil(moving / (trains * cap) - 1e-6), byLine = Math.ceil(rate / (2 * line * free / rt) - 1e-6), wagons = Math.max(1, byLoad, byLine);
      if (wagons <= maxW) return { cap, trains, wagons, locos: Math.ceil(wagons / 4) * trains, stations: 2, platforms: wagons * 2, fill: moving / (trains * wagons * cap), byLine: byLine > byLoad, buffer: moving, theory: Math.max(1, Math.ceil(rate / cap)) };
    }
    return null;
  }
  const units = Math.max(1, Math.ceil(moving / cap - 1e-6));
  if (v === 'drone') return { cap, units, ports: units * 2, fill: moving / (units * cap), buffer: moving };
  const dock = VEHICLES[v].slots / 120, stations = Math.max(Math.ceil(rate / (2 * line) - 1e-6), Math.ceil(units * dock / rt - 1e-6), 1);
  return { cap, units, stations: stations * 2, fill: moving / (units * cap), buffer: moving };
}
