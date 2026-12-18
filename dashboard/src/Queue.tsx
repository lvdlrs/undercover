import { type ClaimSummary, getJson, type Status } from "./api";
import { claimType, day, money, STATUS_LABELS, VERDICT_LABELS } from "./format";
import { usePolling } from "./hooks";
import { StatusChip } from "./StatusChip";

const STATUSES = Object.keys(STATUS_LABELS) as Status[];

function QueueStatus({ claims }: Readonly<{ claims: ClaimSummary[] }>) {
  return (
    <section className="tiles" aria-label="Queue status">
      <div className="tile">
        <span className="count mono">{claims.length}</span>
        <span>Claims</span>
      </div>
      {STATUSES.map((status) => (
        <div className="tile" key={status}>
          <span className="count mono">
            {claims.filter((claim) => claim.status === status).length}
          </span>
          <StatusChip status={status} />
        </div>
      ))}
    </section>
  );
}

const loadQueue = () => getJson<ClaimSummary[]>("/api/claims");

export function Queue() {
  const { data: claims, failed } = usePolling(loadQueue, 3000, "queue");

  if (!claims) {
    return (
      <p>{failed ? "The backend is not responding." : "Loading claims."}</p>
    );
  }
  return (
    <>
      <QueueStatus claims={claims} />
      <section className="panel">
        <h2>Claims queue</h2>
        <table className="queue">
          <thead>
            <tr>
              <th>Claim</th>
              <th>Customer</th>
              <th>Type</th>
              <th>Summary</th>
              <th className="num">Claimed</th>
              <th>Submitted</th>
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
                <td>{claim.customer_name}</td>
                <td>{claimType(claim.claim_type)}</td>
                <td className="summary">{claim.summary}</td>
                <td className="num mono">{money(claim.amount_claimed)}</td>
                <td>{day(claim.submitted_on)}</td>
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
    </>
  );
}
