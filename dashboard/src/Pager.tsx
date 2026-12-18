const PAGE_SIZES = [5, 10, 25, 50];

interface PagerProps {
  total: number;
  page: number;
  perPage: number;
  onPage: (page: number) => void;
  onPerPage: (perPage: number) => void;
}

export function Pager({
  total,
  page,
  perPage,
  onPage,
  onPerPage,
}: Readonly<PagerProps>) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  const first = total === 0 ? 0 : (page - 1) * perPage + 1;
  const last = Math.min(page * perPage, total);
  return (
    <nav className="pager" aria-label="Pagination">
      <span className="note">
        Showing {first}-{last} of {total}
      </span>
      <label>
        Rows per page{" "}
        <select
          value={perPage}
          onChange={(event) => {
            onPerPage(Number(event.target.value));
          }}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size}
            </option>
          ))}
        </select>
      </label>
      <span className="pages">
        <button
          type="button"
          onClick={() => {
            onPage(page - 1);
          }}
          disabled={page <= 1}
        >
          Previous
        </button>
        <span>
          Page {page} of {pages}
        </span>
        <button
          type="button"
          onClick={() => {
            onPage(page + 1);
          }}
          disabled={page >= pages}
        >
          Next
        </button>
      </span>
    </nav>
  );
}
