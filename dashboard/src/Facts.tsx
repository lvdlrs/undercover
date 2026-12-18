import { Fragment, type ReactNode } from "react";

export function Facts({
  rows,
}: Readonly<{ rows: readonly (readonly [string, ReactNode])[] }>) {
  return (
    <dl className="facts">
      {rows.map(([label, value]) => (
        <Fragment key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </Fragment>
      ))}
    </dl>
  );
}
