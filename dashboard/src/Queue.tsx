import { useState } from "react";
import { type ClaimSummary, getJson, type Status } from "./api";
import { claimType, day, money, STATUS_LABELS, VERDICT_LABELS } from "./format";
import { usePolling } from "./hooks";
import { Pager } from "./Pager";
import { StatusChip } from "./StatusChip";

const STATUSES = Object.keys(STATUS_LABELS) as Status[];

function QueueStatus({ claims }: Readonly<{ claims: ClaimSummary[] }>) {
  return (
    <section className="tiles" aria-label="Queue status">
      {STATUSES.map((status) => (
        <div className="tile" key={status}>
          <StatusChip status={status} />
          <span className="count mono">
            {claims.filter((claim) => claim.status === status).length}
          </span>
        </div>
      ))}
    </section>
  );
}

const loadQueue = () => getJson<ClaimSummary[]>("/api/claims");

export function Queue() {
  const { data: claims, failed } = usePolling(loadQueue, 3000, "queue");
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(10);

  if (!claims) {
    return (
      <p>{failed ? "The backend is not responding." : "Loading claims."}</p>
    );
  }
  const pages = Math.max(1, Math.ceil(claims.length / perPage));
  const current = Math.min(page, pages);
  const shown = claims.slice((current - 1) * perPage, current * perPage);
  return (
    <>
      <h2 className="page-title">Claims queue</h2>
      <QueueStatus claims={claims} />
      <section className="panel">
        <table className="queue">
          <thead>
            <tr>
              <th>Claim</th>
              <th>Customer</th>
              <th>Type</th>
              <th>Summary</th>
              <th className="num">Claimed</th>
              <th>Submitted</th>
              <th>State</th>
              <th>Decision</th>
              <th className="num">Payout</th>
            </tr>
          </thead>
          <tbody>
            {shown.map((claim) => (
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
                <td>
                  {claim.decision ? VERDICT_LABELS[claim.decision] : null}
                </td>
                <td className="num mono">
                  {claim.payout === null ? null : money(claim.payout)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <Pager
          total={claims.length}
          page={current}
          perPage={perPage}
          onPage={setPage}
          onPerPage={(size) => {
            setPerPage(size);
            setPage(1);
          }}
        />
      </section>
    </>
  );
}
