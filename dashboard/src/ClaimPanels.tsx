import {
  type Claim,
  getJson,
  type Policy,
  type PreviousClaim,
  type Step,
} from "./api";
import { Facts } from "./Facts";
import { claimType, day, money, when } from "./format";
import { usePolling } from "./hooks";

export function ClaimPanel({ claim }: Readonly<{ claim: Claim }>) {
  return (
    <section className="panel">
      <h2>Claim</h2>
      <Facts
        rows={[
          ["Type", claimType(claim.claim_type)],
          [
            "Incident",
            `${day(claim.incident_date)}, ${claim.incident_location}`,
          ],
          ["Filed", day(claim.submitted_on)],
          [
            "Claimed",
            <span className="mono">{money(claim.amount_claimed)}</span>,
          ],
        ]}
      />
      <h3>Customer&apos;s story</h3>
      <p className="story">{claim.story}</p>
      <h3>Items claimed</h3>
      <table className="items">
        <tbody>
          {claim.items.map((item) => (
            <tr key={item.description}>
              <td>{item.description}</td>
              <td className="num mono">{money(item.amount)}</td>
            </tr>
          ))}
          <tr className="total">
            <td>Total claimed</td>
            <td className="num mono">{money(claim.amount_claimed)}</td>
          </tr>
        </tbody>
      </table>
      <h3>Documents</h3>
      <div className="docs">
        {claim.documents.map((doc) => (
          <article key={doc.name}>
            <strong>{doc.name}</strong>{" "}
            <span className="mono note">{doc.type}</span>
            <p>{doc.content}</p>
          </article>
        ))}
      </div>
    </section>
  );
}

export function StepsPanel({ claimId }: Readonly<{ claimId: string }>) {
  const { data: steps } = usePolling(
    () => getJson<Step[]>(`/api/claims/${claimId}/steps`),
    2000,
    claimId,
  );
  return (
    <section className="panel">
      <h2>What the agent did</h2>
      {steps?.length === 0 && <p>No steps yet.</p>}
      <ol className="steps">
        {steps?.map((step) => (
          <li key={step.created_at + step.text}>
            {step.text}
            <span className="mono note">{when(step.created_at)}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function PolicyPanel({ policyId }: Readonly<{ policyId: string }>) {
  const { data: policy } = usePolling(
    () => getJson<Policy>(`/api/policies/${policyId}`),
    60000,
    policyId,
  );
  if (!policy) return null;
  return (
    <section className="panel">
      <h2>Policy</h2>
      <Facts
        rows={[
          ["Policy", <span className="mono">{policy.policy_id}</span>],
          ["Plan", claimType(policy.plan)],
          ["Add-ons", policy.add_ons.map(claimType).join(", ") || "None"],
          ["Bought", day(policy.purchased_on)],
          ["Trip", policy.trip.destination],
          [
            "Dates",
            `${day(policy.trip.departs_on)} to ${day(policy.trip.returns_on)}`,
          ],
          [
            "Trip cost",
            <span className="mono">{money(policy.trip.trip_cost)}</span>,
          ],
          ["Travelers", policy.travelers.join(", ")],
        ]}
      />
    </section>
  );
}

export function HistoryPanel({ customerId }: Readonly<{ customerId: string }>) {
  const { data: history } = usePolling(
    () => getJson<PreviousClaim[]>(`/api/customers/${customerId}/claims`),
    60000,
    customerId,
  );
  if (!history) return null;
  return (
    <section className="panel">
      <h2>Earlier claims</h2>
      {history.length === 0 && <p>No earlier claims.</p>}
      <ul className="history">
        {history.map((past) => (
          <li key={past.claim_id}>
            <span className="mono">{past.claim_id}</span> {past.summary}
            <span className="note">
              {day(past.filed_on)}, {claimType(past.outcome)},{" "}
              <span className="mono">{money(past.amount_paid)}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
