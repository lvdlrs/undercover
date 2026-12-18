import { Instructions } from "./Instructions";
import { useHash } from "./hooks";
import { Queue } from "./Queue";

function Page({ hash }: Readonly<{ hash: string }>) {
  if (hash === "" || hash === "#/") return <Queue />;
  if (hash === "#/instructions") return <Instructions />;
  return <p>Page not found.</p>;
}

export function App() {
  const hash = useHash();
  return (
    <>
      <header>
        <h1>UnderCover</h1>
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
