import { ClaimPage } from "./ClaimPage";
import { Instructions } from "./Instructions";
import { useHash } from "./hooks";
import { Queue } from "./Queue";

function Page({ hash }: Readonly<{ hash: string }>) {
  if (hash === "" || hash === "#/") return <Queue />;
  if (hash === "#/instructions") return <Instructions />;
  const claim = /^#\/claims\/([^/]+)$/.exec(hash);
  if (claim) return <ClaimPage claimId={claim[1]} />;
  return <p>Page not found.</p>;
}

export function App() {
  const hash = useHash();
  return (
    <>
      <header>
        <h1>
          UnderCover <span className="tagline">claims pilot</span>
        </h1>
        <nav>
          <a
            href="#/"
            aria-current={hash === "" || hash === "#/" ? "page" : undefined}
          >
            Queue
          </a>
          <a
            href="#/instructions"
            aria-current={hash === "#/instructions" ? "page" : undefined}
          >
            Instructions
          </a>
        </nav>
      </header>
      <main>
        <Page hash={hash} />
      </main>
    </>
  );
}
