import { useState } from "react";

const providers = [
  ["brave", "Brave Search"],
  ["tavily", "Tavily"],
  ["exa", "Exa"],
];
const inputClass = "mt-1 w-full rounded-md border border-border-default bg-surface-secondary px-3 py-2 text-text-primary focus-visible:outline-2 focus-visible:outline-primary";

export default function CompareSearchForm({ onSubmit, onCancel, disabled }) {
  const [providerIds, setProviderIds] = useState(providers.map(([id]) => id));

  return (
    <form
      aria-labelledby="compare-heading"
      className="mt-4 grid gap-4 rounded-xl border border-border-default bg-surface-primary p-4 text-sm text-text-primary"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        onSubmit({ providerIds, monthlyRequests: Number(data.get("monthlyRequests")), budget: Number(data.get("budget")), currency: "USD" });
      }}
    >
      <h2 id="compare-heading" className="text-base font-semibold">Compare search APIs</h2>
      <fieldset className="flex flex-wrap gap-3" disabled={disabled}>
        <legend className="mb-1 text-text-secondary">Providers</legend>
        {providers.map(([id, name]) => (
          <label key={id} className="flex items-center gap-2">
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
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Basic searches per month
          <input className={inputClass} name="monthlyRequests" type="number" min="1" max="10000000" step="1" defaultValue="2000" required />
        </label>
        <label>
          Monthly budget (USD)
          <input className={inputClass} name="budget" type="number" min="0" max="1000000" step="0.01" defaultValue="15" required />
        </label>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="submit" disabled={disabled || !providerIds.length} className="rounded-md bg-primary px-3 py-2 font-medium text-primary-fg disabled:opacity-50">
          Compare plans
        </button>
        <button type="button" onClick={onCancel} className="rounded-md border border-border-default px-3 py-2">Cancel</button>
      </div>
    </form>
  );
}
