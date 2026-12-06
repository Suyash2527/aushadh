import type { ScenarioChange } from "../ai/schemas";
import type { Network } from "../schemas";

/** Apply a validated what-if change to produce an updated Network snapshot without mutating the input. */
export function applyScenarioChange(network: Network, change: ScenarioChange): Network {
  if (change.kind === "demand_change") {
    const factor = 1 + change.percent / 100;
    return {
      ...network,
      stock: network.stock.map((record) =>
        record.facilityId === change.facilityId && record.medicineId === change.medicineId
          ? {
              ...record,
              dailyUsage: record.dailyUsage.map((qty) =>
                Math.max(0, Math.round(qty * factor * 100) / 100),
              ),
            }
          : record,
      ),
    };
  }
  if (change.kind === "route_closed") {
    return {
      ...network,
      routes: network.routes.filter(
        (route) => !(route.fromId === change.fromId && route.toId === change.toId),
      ),
    };
  }
  return {
    ...network,
    medicines: network.medicines.map((medicine) =>
      medicine.id === change.medicineId ? { ...medicine, leadTimeDays: change.days } : medicine,
    ),
  };
}
