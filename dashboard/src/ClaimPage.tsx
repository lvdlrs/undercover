import { type Claim, getJson } from "./api";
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
      <p>
        <a href="#/">Back to the queue</a>
      </p>
      <h2>
        <span className="mono">{claim.claim_id}</span> {claim.summary}{" "}
        <StatusChip status={claim.status} />
      </h2>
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
