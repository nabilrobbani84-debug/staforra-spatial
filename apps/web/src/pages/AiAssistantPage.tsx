import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Bot, Database, Send, ShieldCheck, Sparkles } from 'lucide-react';
import { Badge, Button, DataCard, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { PageTransition } from '@/lib/motion/PageTransition';

interface AiQueryResponse {
  prompt: string;
  intent: string;
  mode: 'LLM_GROUNDED' | 'LIVE_DATA_ANALYTICS_ENGINE';
  llmConfigured: boolean;
  provider: string | null;
  answer: string;
  reasoning: string;
  recommendations: string[];
  supportingRecords: Array<Record<string, unknown>>;
  safetyNotice: string;
}

const SAMPLE_PROMPTS = [
  'Find available backend developers for the next project.',
  'Which department has the highest workload?',
  'Show employees with advanced Laravel skills.',
  'Identify employees with remaining capacity above 30%.',
  'Which projects are at risk due to insufficient staffing?',
  'Summarize overallocated employees and active conflicts.',
] as const;

export function AiAssistantPage() {
  const [prompt, setPrompt] = useState('');
  const [history, setHistory] = useState<AiQueryResponse[]>([]);

  const statusQuery = useQuery({
    queryKey: ['ai', 'status'],
    queryFn: () =>
      api.get<{
        data: { llmConfigured: boolean; provider: string | null; mode: string; note: string };
      }>('/api/ai/status'),
  });

  const queryMut = useMutation({
    mutationFn: (text: string) => api.post<{ data: AiQueryResponse }>('/api/ai/query', { prompt: text }),
    onSuccess: (res) => {
      setHistory((prev) => [res.data, ...prev]);
      setPrompt('');
    },
  });

  const submitPrompt = (text: string) => {
    if (!text.trim() || queryMut.isPending) return;
    queryMut.mutate(text.trim());
  };

  const status = statusQuery.data?.data;

  return (
    <PageTransition className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-[#F4F7FC] sm:text-2xl">
              AI Workforce Intelligence Assistant
            </h1>
            {status && (
              <Badge variant={status.llmConfigured ? 'success' : 'cyan'} dot>
                {status.llmConfigured
                  ? `LLM Grounded (${status.provider})`
                  : 'Live PostgreSQL Analytics Engine (No External LLM Key)'}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-[#91A0B7]">
            Ask natural-language questions about capacity, skills, workload imbalances, and staffing risk—grounded 100% in live backend data.
          </p>
        </div>
      </div>

      {/* Honest Provider Status Banner */}
      {status && (
        <div className="glass-panel rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-[#CBD5E8]">
            <Database className="h-4 w-4 text-[#43D9FF] shrink-0" />
            <span>{status.note}</span>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#31D6A0]">
            <ShieldCheck className="h-3.5 w-3.5" />
            Read-Only Guardrails Enforced
          </span>
        </div>
      )}

      {/* Query Composer */}
      <DataCard
        title="Ask Staffora Intelligence"
        subtitle="Select a quick intelligence query or type your own workforce analysis question"
        accent="primary"
        icon={<Bot className="h-4 w-4 text-[#8B7CFF]" />}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitPrompt(prompt);
          }}
          className="flex flex-col gap-2.5 sm:flex-row"
        >
          <div className="flex-1">
            <Input
              placeholder="e.g. Find available backend developers with remaining capacity above 30%..."
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
            />
          </div>
          <Button type="submit" variant="primary" loading={queryMut.isPending} className="shrink-0">
            <Send className="h-4 w-4" />
            Analyze Live Data
          </Button>
        </form>

        <div className="mt-3 flex flex-wrap gap-1.5">
          {SAMPLE_PROMPTS.map((sp) => (
            <button
              key={sp}
              type="button"
              onClick={() => submitPrompt(sp)}
              disabled={queryMut.isPending}
              className="rounded-full border border-[rgba(148,163,204,0.18)] bg-[#101827]/90 px-3 py-1.5 text-[11px] text-[#CBD5E8] transition-colors cursor-pointer hover:border-[#43D9FF]/50 hover:text-[#43D9FF]"
            >
              <Sparkles className="mr-1 inline h-3 w-3 text-[#8B7CFF]" />
              {sp}
            </button>
          ))}
        </div>
      </DataCard>

      {/* Grounded Responses Feed */}
      <div className="space-y-4">
        {history.map((item, idx) => (
          <DataCard
            key={`${item.prompt}-${idx}`}
            title={item.prompt}
            subtitle={`Intent: ${item.intent} • Mode: ${item.mode}`}
            accent="cyan"
            badge={<Badge variant="cyan">{item.supportingRecords.length} Live Records Cited</Badge>}
          >
            <div className="space-y-4">
              <div className="whitespace-pre-line text-xs sm:text-sm leading-relaxed text-[#F4F7FC]">
                {item.answer}
              </div>

              <div className="rounded-xl bg-[#101827]/90 border border-[rgba(148,163,204,0.14)] p-3 space-y-1.5 text-xs">
                <p className="font-semibold text-[#43D9FF]">Data Reasoning &amp; Methodology</p>
                <p className="text-[#91A0B7]">{item.reasoning}</p>
                {item.recommendations.length > 0 && (
                  <div className="pt-1.5">
                    <p className="font-semibold text-[#31D6A0]">Recommended Next Actions:</p>
                    <ul className="mt-1 list-disc pl-4 space-y-0.5 text-[#CBD5E8]">
                      {item.recommendations.map((rec) => (
                        <li key={rec}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              {item.supportingRecords.length > 0 && (
                <div className="overflow-x-auto rounded-xl border border-[rgba(148,163,204,0.14)]">
                  <table className="w-full text-left text-[11px]">
                    <thead className="bg-[#101827] text-[10px] uppercase text-[#91A0B7]">
                      <tr>
                        {Object.keys(item.supportingRecords[0]!).map((col) => (
                          <th key={col} className="px-3 py-2">
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[rgba(148,163,204,0.08)]">
                      {item.supportingRecords.slice(0, 10).map((row, rIdx) => (
                        <tr key={rIdx} className="hover:bg-[#162235]/50">
                          {Object.values(row).map((val, cIdx) => (
                            <td key={cIdx} className="px-3 py-2 font-mono-tech text-[#CBD5E8]">
                              {Array.isArray(val) ? val.join(', ') : String(val ?? '—')}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <p className="text-[10px] text-[#64748B]">{item.safetyNotice}</p>
            </div>
          </DataCard>
        ))}
      </div>
    </PageTransition>
  );
}
