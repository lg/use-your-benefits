import type { Benefit } from '@lib/types';
import { useBenefits } from '../../context/BenefitsContext';

const monthLabel = (date: string, month: 'short' | 'long') =>
  new Date(date).toLocaleDateString('en-US', { month, timeZone: 'UTC' });

export function ManualEntriesTab({ benefits }: { benefits: Benefit[] }) {
  const { selectedYear, onManualUsageChange } = useBenefits();
  const manualBenefits = benefits.filter(benefit => benefit.manualEntry);

  return (
    <div>
      <h3 className="font-semibold">Benefits used in {selectedYear}</h3>
      <p className="text-slate-400 text-sm mt-1">
        Card statements do not show these benefits. Enter the dollars used each month, or 0 if none was used. Past months left blank are not counted. To enter another year, select it on the dashboard first.
      </p>
      <p className="text-slate-300 text-sm mt-2 mb-4">
        Recommended: have your AI agent fill these out, using connectors to these services or to the email account that gets their receipts.
      </p>
      <div className="border border-slate-700 rounded-lg divide-y divide-slate-700">
        {manualBenefits.map(benefit => (
          <div key={benefit.id} className="manual-entry p-4">
            <div className="flex flex-wrap justify-between gap-x-4 mb-3">
              <h4 className="font-semibold">{benefit.name}</h4>
              <p className="text-slate-400 text-sm">
                {benefit.manualUpdatedAt
                  ? `Last updated ${new Date(benefit.manualUpdatedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`
                  : 'Never updated'}
              </p>
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {benefit.periods?.map(period => (
                <label key={period.startDate} className="text-xs text-slate-400">
                  {monthLabel(period.startDate, 'short')}
                  <input
                    type="number"
                    inputMode="decimal"
                    min={0}
                    max={period.allowance}
                    step={0.01}
                    aria-label={`${benefit.name} used in ${monthLabel(period.startDate, 'long')} ${selectedYear}`}
                    title={period.allowance ? `Up to $${period.allowance}` : period.unavailableReason}
                    placeholder={period.allowance ? `of ${period.allowance}` : undefined}
                    disabled={!period.allowance || Date.parse(period.startDate) > Date.now()}
                    defaultValue={period.transactions?.[0]?.amount}
                    onChange={({ target }) => {
                      if (!target.validity.valid) return;
                      onManualUsageChange(benefit.id, period.startDate.slice(0, 7), target.value === '' ? undefined : Number(target.value));
                    }}
                    className="manual-entry-input mt-1"
                  />
                </label>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
