import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import { Badge } from "../ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { LoadingBlock } from "../brand/Loader";
import { axiosGet, axiosPatch } from "../../lib/api";
import type { AiProviderName, AiSettings } from "../../interface/ai.interface";

const NAMES: Record<AiProviderName, string> = { gemini: "Google Gemini", openai: "OpenAI", anthropic: "Anthropic Claude" };
const FEATURE: Record<string, string> = { "candidate-analysis": "Candidate analysis", "course-draft": "Course drafts", "question-writer": "Question drafts" };

/**
 * Owner-only AI settings (spec 7 S5): which AI services have a key on the server, and which one
 * answers. Keys live only in the server's environment; this card never shows or takes one.
 */
export const AiSettingsCard = () => {
  const cache = useQueryClient();
  const settings = useQuery({ queryKey: ["ai-settings"], queryFn: async () => (await axiosGet("settings/ai", true)) as AiSettings, retry: false });
  const choose = useMutation({
    mutationFn: async (provider: AiProviderName) => (await axiosPatch("settings/ai", { provider }, true)) as AiSettings,
    onSuccess: (data) => { cache.setQueryData(["ai-settings"], data); toast.success(`${NAMES[data.active]} now answers the AI features.`); },
    onError: (e) => toast.error(e instanceof Error ? e.message : "The AI service was not changed."),
  });
  const s = settings.data;
  const usage = s?.usage_30_days ?? [];
  const calls = usage.reduce((n, u) => n + u.calls, 0);
  const failures = usage.reduce((n, u) => n + u.failures, 0);

  return (
    <Card>
      <CardHeader>
        <CardTitle>AI service.</CardTitle>
        <CardDescription>Which AI writes candidate analyses, course drafts and question drafts. Keys are set on the server, never here.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        {settings.isLoading && <LoadingBlock className="h-32 rounded-card" label="Loading the AI settings" />}
        {settings.error && <p role="alert" className="text-destructive">The AI settings did not load. {settings.error.message}</p>}
        {s && (
          <>
            <fieldset className="space-y-2" disabled={choose.isPending}>
              <legend className="text-sm font-medium">Answers the AI features</legend>
              <ul className="divide-y divide-border border-y border-border">
                {s.providers.map((p) => (
                  <li key={p.name} className="py-3 flex flex-wrap items-center gap-3">
                    <label className={`flex items-center gap-3 min-h-11 flex-1 min-w-0 ${p.configured ? "cursor-pointer" : "opacity-60"}`}>
                      <input type="radio" name="ai-provider" className="accent-(--wv-action) w-4 h-4" checked={p.active} disabled={!p.configured} onChange={() => choose.mutate(p.name)} />
                      <span className="min-w-0">
                        <span className="font-semibold">{NAMES[p.name]}</span>
                        <span className="block text-sm text-muted-foreground break-all">{p.model}</span>
                      </span>
                    </label>
                    {p.configured ? <Badge variant="outline">Key set</Badge> : <Badge variant="outline" className="text-muted-foreground">No key</Badge>}
                    {s.fallback === p.name && <Badge variant="outline">Fallback</Badge>}
                  </li>
                ))}
              </ul>
            </fieldset>
            {!s.active_configured && <p role="alert" className="text-destructive">No AI service has a key on the server, so the AI features cannot answer. Add a key to the server's environment.</p>}
            <p className="text-sm text-muted-foreground">
              {s.fallback ? `If ${NAMES[s.active]} fails, ${NAMES[s.fallback]} answers${s.fallback_configured ? "" : " once it has a key"}. ` : "No fallback service is set. "}
              To add a service, set its key in the server's environment and restart it.
            </p>
            <p className="text-sm text-foreground-secondary">
              Last 30 days: {calls ? `${calls} AI call${calls === 1 ? "" : "s"}${failures ? `, ${failures} failed` : ""}` : "no AI calls"}.
              {usage.length > 0 && ` ${usage.map((u) => `${FEATURE[u.feature] ?? u.feature} (${NAMES[u.provider as AiProviderName] ?? u.provider}): ${u.calls}`).join(" · ")}.`}
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
};
