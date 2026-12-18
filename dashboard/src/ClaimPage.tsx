import { type Claim, getJson } from "./api";
import { claimType, day, money, VERDICT_LABELS } from "./format";
import {
  ClaimPanel,
  HistoryPanel,
  PolicyPanel,
  StepsPanel,
} from "./ClaimPanels";
import { DecisionPanel } from "./DecisionPanel";
import { usePolling } from "./hooks";
import { StatusChip } from "./StatusChip";

export function ClaimPage({ claimId }: Readonly<{ claimId: string }>) {
  const {
    data: claim,
    failed,
    reload,
  } = usePolling(() => getJson<Claim>(`/api/claims/${claimId}`), 2000, claimId);

  if (!claim) {
    return <p>{failed ? "Could not load this claim." : "Loading claim."}</p>;
  }
  return (
    <>
      <a className="back" href="#/">
        &larr; Back to the queue
      </a>
      <div className="title">
        <h2 className="page-title">{claim.summary}</h2>
        <StatusChip status={claim.status} />
      </div>
      <p className="subline">
        <span className="mono">{claim.claim_id}</span>
        {" \u00b7 "}
        {claimType(claim.claim_type)}
        {" \u00b7 "}Filed {day(claim.submitted_on)}
      </p>
      <section className="tiles" aria-label="Claim summary">
        <div className="tile stat">
          <span className="note">Claimed</span>
          <span className="value mono">{money(claim.amount_claimed)}</span>
        </div>
        <div className="tile stat">
          <span className="note">Decision</span>
          <span className="value">
            {claim.decision
              ? VERDICT_LABELS[claim.decision.decision]
              : "Pending"}
          </span>
        </div>
        <div className="tile stat">
          <span className="note">Payout</span>
          <span className="value mono">
            {claim.decision ? money(claim.decision.payout) : "-"}
          </span>
        </div>
      </section>
      <div className="layout">
        <ClaimPanel claim={claim} />
        <div className="side">
          <DecisionPanel claim={claim} onSignedOff={reload} />
          <StepsPanel claimId={claimId} />
          <PolicyPanel policyId={claim.policy_id} />
          <HistoryPanel customerId={claim.customer_id} />
        </div>
      </div>
    </>
  );
}
