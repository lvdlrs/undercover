import { type ClaimSummary, getJson } from "./api";
import { claimType, money, VERDICT_LABELS } from "./format";
import { usePolling } from "./hooks";
import { StatusChip } from "./StatusChip";

const loadQueue = () => getJson<ClaimSummary[]>("/api/claims");

export function Queue() {
  const { data: claims, failed } = usePolling(loadQueue, 3000, "queue");

  if (!claims) {
    return (
      <p>{failed ? "The backend is not responding." : "Loading claims."}</p>
    );
  }
  return (
    <section className="panel">
      <h2>Claims queue</h2>
      <table>
        <thead>
          <tr>
            <th>Claim</th>
            <th>Type</th>
            <th>Summary</th>
            <th className="num">Claimed</th>
            <th>Status</th>
            <th>Decision</th>
            <th className="num">Payout</th>
          </tr>
        </thead>
        <tbody>
          {claims.map((claim) => (
            <tr key={claim.claim_id}>
              <td className="mono">
                <a href={`#/claims/${claim.claim_id}`}>{claim.claim_id}</a>
              </td>
              <td>{claimType(claim.claim_type)}</td>
              <td>{claim.summary}</td>
              <td className="num mono">{money(claim.amount_claimed)}</td>
              <td>
                <StatusChip status={claim.status} />
              </td>
              <td>{claim.decision ? VERDICT_LABELS[claim.decision] : "-"}</td>
              <td className="num mono">
                {claim.payout === null ? "-" : money(claim.payout)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
