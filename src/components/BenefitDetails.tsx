import type { BenefitHack } from '@lib/types';

interface BenefitDetailsProps {
  restrictions: string[];
  hacks: BenefitHack[];
}

// Turns [label](https://...) into a link and leaves the rest as text.
function LinkedText({ text }: { text: string }) {
  return text.split(/(\[[^\]]+\]\(https:[^)]+\))/).map(part => {
    const link = part.match(/^\[([^\]]+)\]\((https:[^)]+)\)$/);
    return link ? <a key={part} href={link[2]} target="_blank" rel="noreferrer" className="text-blue-400 hover:text-blue-300">{link[1]}</a> : part;
  });
}

export function BenefitDetails({ restrictions, hacks }: BenefitDetailsProps) {
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const currentHacks = hacks.filter(hack => !hack.until || hack.until >= today);

  return (
    <div className="mt-3 pt-3 border-t border-slate-700 grid grid-cols-[repeat(auto-fit,minmax(14rem,1fr))] gap-x-6 gap-y-3 text-sm text-slate-300">
      <section>
        <h4 className="font-medium text-slate-100 mb-1">Restrictions</h4>
        <ul className="list-disc pl-4 space-y-1">
          {restrictions.map(text => <li key={text}><LinkedText text={text} /></li>)}
        </ul>
      </section>
      {currentHacks.length > 0 && (
        <section>
          <h4 className="font-medium text-slate-100 mb-1">Hacks</h4>
          <ul className="list-disc pl-4 space-y-1">
            {currentHacks.map(({ text, url }) => (
              <li key={text}>
                {text}{' '}
                <a href={url} target="_blank" rel="noreferrer" aria-label={`Source: ${text}`} className="text-xs text-blue-400 hover:text-blue-300">source</a>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
