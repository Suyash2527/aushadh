import { formatUnits } from "@/lib/format";
import type { TransferStatus } from "@/lib/workflow/approvals";
import { STATUS_LABEL } from "../shared/format";
import { useLookup } from "../shared/NetworkContext";
import type { Proposal } from "../shared/types";

/** Hidden data table behind the network diagram, listing every transfer arc in words. */
export function DiagramTable({
  proposals,
  statusOf,
}: {
  proposals: readonly Proposal[];
  statusOf: (id: string) => TransferStatus;
}) {
  const lookup = useLookup();
  // The class sits on a wrapper because tables ignore width: 1px and would widen the page.
  return (
    <div className="visually-hidden">
      <table>
        <caption>Transfers drawn on the network diagram</caption>
        <thead>
          <tr>
            <th scope="col">From</th>
            <th scope="col">To</th>
            <th scope="col">Medicine</th>
            <th scope="col">Quantity</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        <tbody>
          {proposals.map((p) => (
            <tr key={p.id}>
              <td>{lookup.facilityName(p.fromId)}</td>
              <td>{lookup.facilityName(p.toId)}</td>
              <td>{lookup.medicineName(p.medicineId)}</td>
              <td>{formatUnits(p.qty)}</td>
              <td>{STATUS_LABEL[statusOf(p.id)]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
