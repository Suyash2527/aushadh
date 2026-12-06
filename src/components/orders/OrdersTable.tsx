import { formatDate, formatInr } from "@/lib/format";
import { Chip, RiskLabel } from "../shared/Chips";
import { VEN_LABEL, formatUnits } from "../shared/format";
import { useLookup } from "../shared/NetworkContext";
import { orderTargetId } from "../shared/targets";
import type { OrderRow } from "../shared/types";
import styles from "./orders.module.css";

/** Packs per order; exact because the analysis already rounds orderQty up to whole packs. */
function packs(orderQty: number, packSize: number | undefined): string {
  return packSize === undefined ? "–" : formatUnits(orderQty / packSize);
}

/** One order line in priority order. */
function OrderLine({ order }: { order: OrderRow }) {
  const lookup = useLookup();
  const medicine = lookup.medicine(order.medicineId);
  return (
    <tr
      id={orderTargetId(order.facilityId, order.medicineId)}
      tabIndex={-1}
      className={order.status === "deferred" ? styles.deferred : undefined}
    >
      <th scope="row">{lookup.medicineName(order.medicineId)}</th>
      <td>{lookup.facilityName(order.facilityId)}</td>
      <td>{VEN_LABEL[order.ven]}</td>
      <td className={styles.num}>{formatUnits(order.orderQty)}</td>
      <td className={styles.num}>{packs(order.orderQty, medicine?.packSize)}</td>
      <td className={styles.num}>{formatInr(order.estimatedCostInr)}</td>
      <td className={styles.num}>
        {order.orderBy === null ? "No date" : formatDate(order.orderBy)}
      </td>
      <td>
        <RiskLabel risk={order.risk} />
      </td>
      <td>
        <Chip tone={order.status === "funded" ? "ok" : "warning"}>
          {order.status === "funded" ? "Funded" : "Deferred"}
        </Chip>
      </td>
    </tr>
  );
}

/** Orders in funding priority (VEN, then risk, then days left), with funded or deferred status. */
export function OrdersTable({ orders }: { orders: readonly OrderRow[] }) {
  return (
    <div className={styles.scroller}>
      <table className={styles.table}>
        <caption>Orders in funding priority: vital first, then by risk and days left.</caption>
        <thead>
          <tr>
            <th scope="col">Medicine</th>
            <th scope="col">Facility</th>
            <th scope="col">VEN</th>
            <th scope="col" className={styles.num}>
              Qty
            </th>
            <th scope="col" className={styles.num}>
              Packs
            </th>
            <th scope="col" className={styles.num}>
              Cost
            </th>
            <th scope="col" className={styles.num}>
              Order by
            </th>
            <th scope="col">Risk</th>
            <th scope="col">Budget</th>
          </tr>
        </thead>
        <tbody>
          {orders.map((order) => (
            <OrderLine key={`${order.facilityId}|${order.medicineId}`} order={order} />
          ))}
        </tbody>
      </table>
    </div>
  );
}
