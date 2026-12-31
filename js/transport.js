// Transport : combien de wagons, camions ou drones pour tenir un débit malgré la durée du trajet ?
const VEHICLES = {
  train: { slots: 32, fluid: 2400, kmh: 90, road: 1.25, stop: .4513 * 2 }, // quai bloqué 27,08 s à chaque arrêt
  truck: { slots: 48, fluid: 3200, kmh: 55, road: 1.35, stop: 8 / 60 * 2 }, // gare routière : 8 s par arrêt depuis la 1.2 ; camion-citerne de 3 200 m³
  tractor: { slots: 25, kmh: 42, road: 1.35, stop: 8 / 60 * 2 },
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
  const dock = 8 / 60, stations = Math.max(Math.ceil(rate / (2 * line) - 1e-6), Math.ceil(units * dock / rt - 1e-6), 1);
  return { cap, units, stations: stations * 2, fill: moving / (units * cap), buffer: moving };
}

// ---- Gares posées dans une usine ----
// Une arrivée ('src') ou une livraison ('out') peut passer par une gare : n.via, le véhicule, et n.rt, l'aller-retour en minutes. Sans via : un conteneur ou un tuyau, jamais un véhicule supposé.
// v : véhicules servis ; mw : puissance d'une gare ; ref : ce qui la débloque (une gare absente de js/data.js arrive avec son véhicule). Chiffres : js/codex-data.js, vérifiés par tests/stations.test.js.
const STOPS = {
  TruckStation: { v: ['tractor', 'truck'], mw: 20, ref: 'b:TruckStation' }, FluidTruckStation: { v: ['truck'], fl: true, mw: 20, ref: 'b:Truck' },
  TrainDockingStation: { v: ['train'], mw: 50, ref: 'b:Locomotive' }, TrainDockingStationLiquid: { v: ['train'], fl: true, mw: 50, ref: 'b:Locomotive' }, DroneStation: { v: ['drone'], mw: 100, ref: 'b:DroneStation' },
}, HALT = 'TrainStation', HALTMW = 50, RT = 10; // HALT : la gare ferroviaire, une par usine pour tous ses quais ; RT : trajet par défaut
Object.assign(COSTS, {
  TruckStation: { ModularFrame: 15, Rotor: 20, Cable: 50 }, FluidTruckStation: { ModularFrame: 15, Stator: 20, Rubber: 20, Plastic: 50 }, DroneStation: { ModularFrameHeavy: 20, HighSpeedConnector: 20, AluminumPlate: 50, AluminumCasing: 50, ModularFrameLightweight: 10 },
  TrainStation: { SteelPlateReinforced: 10, Plastic: 50, Cement: 50, Wire: 200 }, TrainDockingStation: { Motor: 5, SteelPlateReinforced: 10, Plastic: 25, Cement: 50, Wire: 100 }, TrainDockingStationLiquid: { Motor: 5, SteelPlateReinforced: 10, Plastic: 25, Cement: 50, Wire: 100 },
  Tractor: { ModularFrame: 5, Rotor: 5, IronPlateReinforced: 10 }, Truck: { Motor: 15, SteelPlateReinforced: 20, ModularFrame: 20, Rubber: 50 }, FluidTruck: { Motor: 15, SteelPlateReinforced: 20, ModularFrame: 20, Plastic: 50 },
  Locomotive: { ModularFrame: 5, Motor: 10, SteelPipe: 20, Rubber: 20, Wire: 50 }, FreightWagon: { ModularFrame: 5, SteelPipe: 10, SteelPlate: 10 }, DroneTransport: { Motor: 4, AluminumPlate: 10, ModularFrameLightweight: 1, CircuitBoardHighSpeed: 2, PortableMiner: 1 },
});
const stopOf = n => Object.keys(STOPS).find(b => STOPS[b].v.includes(n.via) && !!STOPS[b].fl === fluid(n.item));
// Un champ venu d'ailleurs : le véhicule existe et sait porter cette pièce, sinon c'est un simple conteneur.
const fixVia = n => { if ((n.k !== 'src' && n.k !== 'out') || !Object.hasOwn(VEHICLES, n.via) || !ITEMS[n.item] || !loadOf(n.via, n.item)) { delete n.via; delete n.rt; } else n.rt = n.rt >= .1 && n.rt <= 600 ? +n.rt : RT; return n; };
/* Gares et véhicules pour q par minute. k : gares de ce côté-ci ; veh : [[véhicule, nombre]…] pour tout le trajet ; bad : trajet trop court.
   Quai et gare routière : deux convoyeurs chacun, comme dans haul(). Port de drones : un drone par paire de ports, et un seul convoyeur compté par port. */
function hop(n, q) {
  const b = stopOf(n), line = lineCap(n.item), h = haul(n.via, { item: n.item, rate: q, rt: n.rt || RT, line }), mw = STOPS[b].mw; if (!h) return { b, mw, line, bad: true, k: Math.max(1, Math.ceil(q / (2 * line) - 1e-6)), veh: [] };
  const k = n.via === 'train' ? h.wagons : n.via === 'drone' ? Math.max(h.units, linesFor(n.item, q)) : h.stations / 2;
  return { ...h, b, mw, line, k, veh: n.via === 'train' ? [['Locomotive', h.locos], ['FreightWagon', h.wagons * h.trains]] : n.via === 'drone' ? [['DroneTransport', k]] : [[n.via === 'tractor' ? 'Tractor' : STOPS[b].fl ? 'FluidTruck' : 'Truck', h.units]] };
}
