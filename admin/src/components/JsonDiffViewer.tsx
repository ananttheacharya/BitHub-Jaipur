export function JsonDiffViewer({
  before,
  after,
  beforeLabel = "Before",
  afterLabel = "After",
}: {
  before: unknown;
  after: unknown;
  beforeLabel?: string;
  afterLabel?: string;
}) {
  const format = (val: unknown) => {
    if (val === null || val === undefined) return "null";
    if (typeof val === "string") {
      try {
        return JSON.stringify(JSON.parse(val), null, 2);
      } catch {
        return val;
      }
    }
    return JSON.stringify(val, null, 2);
  };

  return (
    <div className="diff-grid">
      <div className="diff-pane">
        <div className="diff-pane-header">{beforeLabel}</div>
        <pre className="diff-pre">{format(before)}</pre>
      </div>
      <div className="diff-pane">
        <div className="diff-pane-header">{afterLabel}</div>
        <pre className="diff-pre">{format(after)}</pre>
      </div>
    </div>
  );
}
