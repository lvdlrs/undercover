import {
  type Claim,
  getJson,
  type Policy,
  type PreviousClaim,
  type Step,
} from "./api";
import { claimType, money, when } from "./format";
import { usePolling } from "./hooks";

export function ClaimPanel({ claim }: Readonly<{ claim: Claim }>) {
  return (
    <section className="panel">
      <h2>Claim</h2>
      <p>
        {claimType(claim.claim_type)}, {claim.incident_location}. Happened{" "}
        {claim.incident_date}, filed {claim.submitted_on}.
      </p>
      <p>{claim.story}</p>
      <h3>Items claimed</h3>
      <table>
        <tbody>
          {claim.items.map((item) => (
            <tr key={item.description}>
              <td>{item.description}</td>
              <td className="num mono">{money(item.amount)}</td>
            </tr>
          ))}
          <tr>
            <td>
              <strong>Total claimed</strong>
            </td>
            <td className="num mono">{money(claim.amount_claimed)}</td>
          </tr>
        </tbody>
      </table>
      <h3>Documents</h3>
      {claim.documents.map((doc) => (
        <article key={doc.name}>
          <strong>{doc.name}</strong>{" "}
          <span className="mono note">{doc.type}</span>
          <p>{doc.content}</p>
        </article>
      ))}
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
      <ol>
        {steps?.map((step) => (
          <li key={step.created_at + step.text}>
            <span className="mono note">{when(step.created_at)}</span>{" "}
            {step.text}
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
  const addOns = policy.add_ons.map(claimType).join(", ") || "none";
  return (
    <section className="panel">
      <h2>Policy</h2>
      <p>
        <span className="mono">{policy.policy_id}</span>,{" "}
        {claimType(policy.plan)} plan, bought {policy.purchased_on}.
      </p>
      <p>Add-ons: {addOns}.</p>
      <p>
        Trip to {policy.trip.destination}, {policy.trip.departs_on} to{" "}
        {policy.trip.returns_on}, cost{" "}
        <span className="mono">{money(policy.trip.trip_cost)}</span>.
      </p>
      <p>Travelers: {policy.travelers.join(", ")}.</p>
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
      <ul>
        {history.map((past) => (
          <li key={past.claim_id}>
            <span className="mono">{past.claim_id}</span>, {past.filed_on}:{" "}
            {past.summary}. {claimType(past.outcome)},{" "}
            <span className="mono">{money(past.amount_paid)}</span>.
          </li>
        ))}
      </ul>
    </section>
  );
}
