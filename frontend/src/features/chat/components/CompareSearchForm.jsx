import { useState } from "react";

const providers = [
  ["brave", "Brave Search"],
  ["tavily", "Tavily"],
  ["exa", "Exa"],
];

export default function CompareSearchForm({ onSubmit, onCancel, disabled }) {
  const [providerIds, setProviderIds] = useState(providers.map(([id]) => id));

  return (
    <form
      aria-labelledby="compare-heading"
      className="comparison-form"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit({ providerIds, monthlyRequests: Number(data.get("monthlyRequests")), budget: Number(data.get("budget")), currency: "USD" });
      }}
    >
      <div className="comparison-heading">
        <h2 id="compare-heading">Compare search APIs</h2>
        <button type="button" className="dialog-close" onClick={onCancel} aria-label="Close">
          <i className="ri-close-line" aria-hidden="true" />
        </button>
      </div>
      <fieldset className="flex flex-wrap gap-2" disabled={disabled}>
        <legend className="mb-2">Providers</legend>
        {providers.map(([id, name]) => (
          <label key={id} className="comparison-provider">
            <input
              type="checkbox"
              checked={providerIds.includes(id)}
              onChange={(event) => setProviderIds(event.target.checked
                ? [...providerIds, id]
                : providerIds.filter((selected) => selected !== id))}
            />
            {name}
          </label>
        ))}
      </fieldset>
      {!providerIds.length && <p role="status" className="text-danger">Select at least one provider.</p>}
      <div className="comparison-values">
        <label>
          Basic searches per month
          <input name="monthlyRequests" type="number" min="1" max="10000000" step="1" defaultValue="2000" required />
        </label>
        <label>
          Monthly budget (USD)
          <input name="budget" type="number" min="0" max="1000000" step="0.01" defaultValue="15" required />
        </label>
      </div>
      <div className="comparison-actions">
        <button type="submit" disabled={disabled || !providerIds.length} className="btn-primary disabled:opacity-50">
          Compare plans
        </button>
        <button type="button" onClick={onCancel} className="btn-secondary">Cancel</button>
      </div>
    </form>
  );
}
