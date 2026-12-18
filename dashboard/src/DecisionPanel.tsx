import { type ReactNode, useState } from "react";
import { type Claim, getJson, type Handler, postJson } from "./api";
import { Facts } from "./Facts";
import { money, VERDICT_LABELS, when } from "./format";
import { usePolling } from "./hooks";

const loadHandlers = () => getJson<Handler[]>("/api/handlers");

function SignOffForm({
  claimId,
  onDone,
}: Readonly<{ claimId: string; onDone: () => void }>) {
  const { data } = usePolling(loadHandlers, 60000, "handlers");
  const [chosen, setChosen] = useState("");
  const [failed, setFailed] = useState(false);
  const handlers = (data ?? []).filter((h) => h.can_approve_over_limit);
  const handlerId = chosen || handlers[0]?.handler_id;

  const signOff = () => {
    postJson(`/api/claims/${claimId}/sign-off`, { handler_id: handlerId })
      .then(onDone)
      .catch(() => {
        setFailed(true);
      });
  };

  return (
    <div className="signoff">
      <p>A handler must sign off this payout before it is paid.</p>
      <label>
        Handler{" "}
        <select
          value={handlerId}
          onChange={(event) => {
            setChosen(event.target.value);
          }}
        >
          {handlers.map((h) => (
            <option key={h.handler_id} value={h.handler_id}>
              {h.name}
            </option>
          ))}
        </select>
      </label>{" "}
      <button type="button" onClick={signOff} disabled={!handlerId}>
        Sign off
      </button>
      {failed && <p>The sign-off did not go through.</p>}
    </div>
  );
}

export function DecisionPanel({
  claim,
  onSignedOff,
}: Readonly<{ claim: Claim; onSignedOff: () => void }>) {
  const { decision, payment, sign_off: signOff } = claim;
  if (!decision) {
    return (
      <section className="panel">
        <h2>Decision</h2>
        <p>No decision yet.</p>
      </section>
    );
  }
  let paid = "Not paid";
  if (payment)
    paid = `Paid ${money(payment.amount)} on ${when(payment.paid_at)}`;
  else if (decision.decision === "approve") paid = "Not paid yet.";
  const rows: [string, ReactNode][] = [
    ["Decision", <strong>{VERDICT_LABELS[decision.decision]}</strong>],
    ["Payout", <span className="mono">{money(decision.payout)}</span>],
    ["Policy section", decision.policy_section],
    ["Payment", paid],
  ];
  if (signOff) {
    rows.push([
      "Sign-off",
      `${signOff.handler_name}, ${when(signOff.signed_off_at)}`,
    ]);
  }
  return (
    <section className="panel">
      <h2>Decision</h2>
      <Facts rows={rows} />
      <p className="reason">{decision.reason}</p>
      {claim.status === "waiting_for_sign_off" && (
        <SignOffForm claimId={claim.claim_id} onDone={onSignedOff} />
      )}
    </section>
  );
}
