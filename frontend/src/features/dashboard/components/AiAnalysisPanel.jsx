import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import api from '@/utils/httpMethods';
import SidePanel from '@/features/transactions/components/SidePanel';
import { Button } from '@/components/ui/button';

/** The AI's reading of the person's net worth: where they stand, and the three things that would help most. */
export default function AiAnalysisPanel({ onClose }) {
  const [state, setState] = useState({ loading: true });

  const run = useCallback(() => {
    setState({ loading: true });
    api
      .post('/net-worth/analyze')
      .then((res) => setState({ ...(res?.data || res) }))
      .catch(() => setState({ message: 'Could not reach the AI. Please try again.' }));
  }, []);

  useEffect(() => {
    run();
  }, [run]);

  const { loading, analysis, message, used, limit } = state;

  return (
    <SidePanel open center onClose={onClose} title="AI analysis">
      <div className="flex flex-col gap-3.5">
        <span className="w-fit rounded-full bg-bg4 px-2.5 py-1 text-xs font-bold tracking-wide text-accent">AI SUGGESTIONS</span>

        {loading && (
          <div className="flex flex-col gap-2.5" aria-label="Loading">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-16 animate-pulse rounded-2xl bg-bg3" />
            ))}
          </div>
        )}

        {!loading && message && <p className="rounded-2xl bg-bg3 p-3.5 text-sm text-text2">{message}</p>}

        {!loading && analysis && (
          <>
            <p className="text-[15px] leading-relaxed text-text2">{analysis.summary}</p>
            <p role="note" className="rounded-2xl border border-red/40 bg-bg3 p-3 text-sm leading-snug text-text">
              <AlertTriangle size={16} aria-hidden="true" className="mr-1.5 inline -translate-y-px text-red" />These are AI suggestions, not financial advice. They rest only on your numbers today and can be wrong. Check them yourself, or ask someone who knows, before any big step.
            </p>
            <ol className="flex flex-col gap-2.5">
              {analysis.tips.map((tip, i) => (
                <li key={tip.title} className="flex gap-3 rounded-2xl bg-bg3 p-3">
                  <span aria-hidden="true" className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[11px] bg-bg2 font-headline font-bold text-accent">{i + 1}</span>
                  <span className="min-w-0">
                    <span className="block text-[15px] font-bold text-text">{tip.title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-text2">{tip.body}</span>
                  </span>
                </li>
              ))}
            </ol>
          </>
        )}

        <p className="text-[13px] leading-snug text-text3">
          The AI saw your totals and debts only, never names or account numbers. Today&apos;s numbers, no forecasts.
          {used != null && limit != null && ` You have used ${used} of ${limit} AI requests today.`}
        </p>

        <div className="flex gap-2.5">
          <Button type="button" variant="outline" onClick={onClose} className="h-11 flex-1 rounded-[999px] border-border bg-transparent text-text">Close</Button>
          <Button type="button" disabled={loading} onClick={run} className="h-11 flex-1 rounded-[999px] bg-accent active:brightness-90 active:scale-[0.98] font-bold text-white">Analyze again</Button>
        </div>
      </div>
    </SidePanel>
  );
}
