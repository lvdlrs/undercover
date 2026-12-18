import { getText } from "./api";
import { usePolling } from "./hooks";

const loadInstructions = () => getText("/api/instructions");

export function Instructions() {
  const { data: text, failed } = usePolling(loadInstructions, 30000, "instr");

  if (text === null) {
    return <p>{failed ? "The backend is not responding." : "Loading."}</p>;
  }
  return (
    <section className="panel">
      <h2>Agent instructions</h2>
      <p className="note">Read only.</p>
      <pre>{text}</pre>
    </section>
  );
}
