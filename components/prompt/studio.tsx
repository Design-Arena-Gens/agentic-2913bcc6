"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { formatDistanceToNow } from "date-fns";
import { toast } from "react-hot-toast";
import { ClipboardCopy, Download, Sparkles, RefreshCw, History, Wand2, Check } from "lucide-react";

import {
  type PromptArtifact,
  type PromptConfig,
  buildPrompt,
  craftWorkflow,
  promptSchema
} from "@/lib/prompt-engine";
import { PROMPT_TEMPLATES, type PromptTemplate } from "@/lib/prompt-templates";
import { cn } from "@/lib/utils";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";

interface BuilderState extends PromptConfig {
  draftName: string;
  lastUpdated: number;
}

const toneOptions = [
  { value: "balanced", label: "Balanced", description: "Analytical yet approachable" },
  { value: "visionary", label: "Visionary", description: "Inspiring, future-oriented" },
  { value: "critical", label: "Critical", description: "Rigorous, incisive critique" },
  { value: "empathetic", label: "Empathetic", description: "Human-centered and warm" },
  { value: "technical", label: "Technical", description: "Precise, expert-level detail" },
  { value: "narrative", label: "Narrative", description: "Story-driven with motifs" }
];

const stylePalette = [
  "structured",
  "analytical",
  "story-driven",
  "data-backed",
  "playful",
  "socratic",
  "contrarian",
  "step-by-step",
  "bullet-first",
  "metaphor-rich"
];

const constraintSuggestions = [
  "Cite credible sources when making factual claims.",
  "Highlight trade-offs or second-order effects.",
  "Avoid generic statements; use concrete examples.",
  "Flag assumptions and request missing information."
];

const formatOptions = [
  "bullet blueprint",
  "table + summary",
  "narrative walkthrough",
  "framework comparison",
  "decision memo",
  "experiment plan"
];

const defaultState: BuilderState = {
  objective: "",
  audience: "",
  context: "",
  tone: "balanced",
  styleGuidance: ["structured"],
  constraints: [],
  successCriteria: [],
  outputFormat: "bullet blueprint",
  creativity: 6,
  length: "standard",
  advancedDirectives: [],
  persona: "",
  draftName: "Untitled prompt",
  lastUpdated: Date.now()
};

const STORAGE_KEY = "prompt-studio-history";

export function PromptStudio() {
  const [builderState, setBuilderState] = useState<BuilderState>(() => {
    if (typeof window === "undefined") return defaultState;
    return defaultState;
  });
  const [history, setHistory] = useState<Array<PromptArtifact & { savedAt: number; id: string }>>([]);
  const [selectedTemplate, setSelectedTemplate] = useState<PromptTemplate | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(STORAGE_KEY);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as Array<PromptArtifact & { savedAt: number; id: string }>;
        setHistory(parsed);
      } catch {
        // ignore corrupted cache
      }
    }
  }, []);

  const artifact = useMemo(() => {
    try {
      const parsed = promptSchema.parse(builderState);
      return buildPrompt(parsed);
    } catch {
      return null;
    }
  }, [builderState]);

  const workflow = useMemo(() => {
    try {
      const parsed = promptSchema.parse(builderState);
      return craftWorkflow(parsed);
    } catch {
      return null;
    }
  }, [builderState]);

  const updateField = useCallback(<K extends keyof BuilderState>(key: K, value: BuilderState[K]) => {
    setBuilderState((prev) => ({
      ...prev,
      [key]: value,
      lastUpdated: Date.now()
    }));
  }, []);

  const toggleStyle = useCallback(
    (value: string) => {
      setBuilderState((prev) => {
        const exists = prev.styleGuidance.includes(value);
        const styleGuidance = exists ? prev.styleGuidance.filter((item) => item !== value) : [...prev.styleGuidance, value];
        return { ...prev, styleGuidance, lastUpdated: Date.now() };
      });
    },
    [setBuilderState]
  );

  const addListItem = useCallback(
    (key: "constraints" | "successCriteria" | "advancedDirectives", item: string) => {
      if (!item.trim()) return;
      setBuilderState((prev) => {
        const nextItems = Array.from(new Set([...prev[key], item.trim()]));
        return { ...prev, [key]: nextItems, lastUpdated: Date.now() };
      });
    },
    []
  );

  const removeListItem = useCallback((key: "constraints" | "successCriteria" | "advancedDirectives", item: string) => {
    setBuilderState((prev) => ({
      ...prev,
      [key]: prev[key].filter((entry) => entry !== item),
      lastUpdated: Date.now()
    }));
  }, []);

  const resetBuilder = useCallback(() => {
    setBuilderState(defaultState);
    setSelectedTemplate(null);
    toast.success("Builder reset to a fresh canvas.");
  }, []);

  const loadTemplate = useCallback((template: PromptTemplate) => {
    setSelectedTemplate(template);
    setBuilderState((prev) => ({
      ...prev,
      draftName: template.title,
      objective: template.description,
      context: template.structure.join("\n"),
      successCriteria: ["Response must be structured against each lens outlined.", "Highlight blind spots and key risks."],
      constraints: ["Avoid repeating template text verbatim.", "Translate the structure into actionable instructions."],
      tone: "visionary",
      persona: "a senior prompt engineer facilitating AI co-creation workshops",
      outputFormat: "table + summary",
      styleGuidance: ["structured", "socratic", "metaphor-rich"],
      creativity: 7,
      length: "extended",
      lastUpdated: Date.now()
    }));
    toast.success(`Loaded template: ${template.title}`);
  }, []);

  const persistHistory = useCallback(
    (entry: PromptArtifact & { savedAt: number; id: string }) => {
      setHistory((prev) => {
        const updated = [entry, ...prev.filter((item) => item.id !== entry.id)].slice(0, 12);
        if (typeof window !== "undefined") {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
        }
        return updated;
      });
    },
    []
  );

  const snapshotPrompt = useCallback(() => {
    if (!artifact) {
      toast.error("Complete the required fields before saving.");
      return;
    }
    const id = `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    persistHistory({
      ...artifact,
      savedAt: Date.now(),
      id
    });
    toast.success("Prompt saved to history");
  }, [artifact, persistHistory]);

  const copyPrompt = useCallback(async () => {
    if (!artifact) {
      toast.error("Nothing to copy yet—complete your prompt first.");
      return;
    }
    await navigator.clipboard.writeText(artifact.prompt);
    setCopied(true);
    toast.success("Prompt copied to clipboard");
    setTimeout(() => setCopied(false), 2500);
  }, [artifact]);

  const exportPrompt = useCallback(() => {
    if (!artifact) return;
    const blob = new Blob([artifact.prompt], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${artifact.title.replace(/\s+/g, "-").toLowerCase()}.txt`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    toast.success("Prompt exported as .txt");
  }, [artifact]);

  const hydrateFromHistory = useCallback(
    (entryId: string) => {
      const entry = history.find((item) => item.id === entryId);
      if (!entry) return;
      setBuilderState((prev) => ({
        ...prev,
        draftName: entry.title,
        objective: entry.prompt.split("Objective:\n")[1]?.split("\n\nContext")[0]?.trim() ?? prev.objective,
        context: entry.prompt.includes("Context:\n")
          ? entry.prompt.split("Context:\n")[1]?.split("\n\nAudience")[0]?.trim() ?? prev.context
          : prev.context,
        audience: entry.prompt.includes("Audience:\n")
          ? entry.prompt.split("Audience:\n")[1]?.split("\n\nConstraints")[0]?.split("\n\nOutput expectations")[0]?.trim() ??
            prev.audience
          : prev.audience,
        lastUpdated: Date.now()
      }));
      toast.success("History snapshot restored. Fine-tune and iterate.");
    },
    [history]
  );

  return (
    <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 pb-24 pt-12">
      <HeroHeader />
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <BuilderPanel
          state={builderState}
          updateField={updateField}
          toggleStyle={toggleStyle}
          addListItem={addListItem}
          removeListItem={removeListItem}
          resetBuilder={resetBuilder}
        />
        <RightColumn
          artifact={artifact}
          workflow={workflow}
          onCopy={copyPrompt}
          onExport={exportPrompt}
          onSave={snapshotPrompt}
          copied={copied}
        />
      </section>
      <section className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <TemplateGallery selectedTemplate={selectedTemplate} loadTemplate={loadTemplate} />
        <HistoryPanel entries={history} hydrate={hydrateFromHistory} />
      </section>
    </div>
  );
}

function HeroHeader() {
  return (
    <div className="relative overflow-hidden rounded-3xl border border-border/60 bg-gradient-to-br from-primary/20 via-background to-background p-10 shadow-[0_25px_80px_-40px_rgba(124,58,237,0.65)]">
      <div className="relative z-10 flex flex-col gap-6">
        <Badge variant="outline" className="w-fit border-accent/40 text-accent/90">
          <Sparkles className="h-3.5 w-3.5" /> Prompt Architect Studio
        </Badge>
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">
          Construct elite prompts with an intelligent companion engineered for craft, clarity, and creativity.
        </h1>
        <p className="max-w-3xl text-lg text-muted-foreground">
          This studio fuses prompt engineering heuristics, critical checkpoints, and dynamic scaffolding to help you design
          prompts that hit the mark on the first run. Layer personas, guardrails, storytelling, and validation criteria—
          then iterate with instant feedback loops.
        </p>
        <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
          <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-4 py-2">
            <Wand2 className="h-4 w-4 text-accent" />
            Adaptive tone orchestration
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-4 py-2">
            <History className="h-4 w-4 text-primary" />
            Snapshots & iteration trails
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-border/60 bg-background/80 px-4 py-2">
            <Sparkles className="h-4 w-4 text-foreground" />
            Embedded quality scorecard
          </span>
        </div>
      </div>
      <motion.div
        className="absolute -right-20 -top-10 h-72 w-72 rounded-full bg-primary/40 blur-3xl"
        animate={{ opacity: [0.55, 0.3, 0.55] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
      />
    </div>
  );
}

interface BuilderPanelProps {
  state: BuilderState;
  updateField: <K extends keyof BuilderState>(key: K, value: BuilderState[K]) => void;
  toggleStyle: (value: string) => void;
  addListItem: (key: "constraints" | "successCriteria" | "advancedDirectives", value: string) => void;
  removeListItem: (key: "constraints" | "successCriteria" | "advancedDirectives", value: string) => void;
  resetBuilder: () => void;
}

function BuilderPanel({ state, updateField, toggleStyle, addListItem, removeListItem, resetBuilder }: BuilderPanelProps) {
  const [constraintDraft, setConstraintDraft] = useState("");
  const [successDraft, setSuccessDraft] = useState("");
  const [advancedDraft, setAdvancedDraft] = useState("");

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle>Prompt Intent Canvas</CardTitle>
            <CardDescription>Set the high-signal context. The rest of the system adapts around it.</CardDescription>
          </div>
          <Button variant="ghost" onClick={resetBuilder} className="gap-2 text-sm">
            <RefreshCw className="h-4 w-4" /> Reset
          </Button>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid gap-4">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium text-muted-foreground">Prompt title</span>
              <Input value={state.draftName} onChange={(event) => updateField("draftName", event.target.value)} />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium text-muted-foreground">Objective</span>
              <Textarea
                rows={4}
                placeholder="What outcome must the AI unlock? Describe the decision, asset, or insight you need."
                value={state.objective}
                onChange={(event) => updateField("objective", event.target.value)}
              />
            </label>
            <label className="flex flex-col gap-2">
              <span className="text-sm font-medium text-muted-foreground">Critical context</span>
              <Textarea
                rows={4}
                placeholder="Describe the backdrop, constraints, examples, or stakeholders that matter."
                value={state.context}
                onChange={(event) => updateField("context", event.target.value)}
              />
            </label>
            <div className="grid gap-2">
              <span className="text-sm font-medium text-muted-foreground">Primary audience</span>
              <Input
                placeholder="E.g. 'Busy CTOs evaluating platform migrations'"
                value={state.audience}
                onChange={(event) => updateField("audience", event.target.value)}
              />
            </div>
            <div className="grid gap-2">
              <span className="text-sm font-medium text-muted-foreground">Persona to emulate</span>
              <Input
                placeholder="E.g. 'seasoned product strategist with B2B SaaS background'"
                value={state.persona}
                onChange={(event) => updateField("persona", event.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Voice, format & depth</CardTitle>
          <CardDescription>Shape tone, style, and delivery to match the moment.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <span className="text-sm font-semibold text-muted-foreground">Tone spectrum</span>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {toneOptions.map((tone) => (
                <button
                  key={tone.value}
                  onClick={() => updateField("tone", tone.value as BuilderState["tone"])}
                  className={cn(
                    "flex flex-col items-start rounded-xl border border-transparent bg-secondary/40 p-4 text-left transition hover:border-accent/40",
                    state.tone === tone.value && "border-accent/80 bg-accent/15 text-accent-foreground shadow-glow"
                  )}
                >
                  <span className="text-sm font-medium">{tone.label}</span>
                  <span className="text-xs text-muted-foreground">{tone.description}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <span className="text-sm font-semibold text-muted-foreground">Style ingredients</span>
            <div className="mt-3 flex flex-wrap gap-2">
              {stylePalette.map((style) => {
                const active = state.styleGuidance.includes(style);
                return (
                  <button
                    key={style}
                    onClick={() => toggleStyle(style)}
                    className={cn(
                      "rounded-full border border-border/50 px-4 py-1.5 text-xs font-medium uppercase tracking-wide transition hover:border-accent/60",
                      active && "border-accent/80 bg-accent/15 text-accent-foreground shadow-glow"
                    )}
                  >
                    {active && <Check className="mr-1 inline h-3 w-3" />}
                    {style}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-muted-foreground">Output format</span>
              <select
                className="h-11 w-full rounded-lg border border-input bg-background px-4 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                value={state.outputFormat}
                onChange={(event) => updateField("outputFormat", event.target.value)}
              >
                {formatOptions.map((option) => (
                  <option key={option}>{option}</option>
                ))}
              </select>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-muted-foreground">Response length</span>
              <div className="flex gap-2">
                {(["flash", "concise", "standard", "extended"] as const).map((option) => (
                  <Button
                    key={option}
                    variant={state.length === option ? "accent" : "outline"}
                    className="flex-1 capitalize"
                    onClick={() => updateField("length", option)}
                  >
                    {option}
                  </Button>
                ))}
              </div>
            </label>
          </div>

          <div>
            <div className="flex items-center justify-between text-sm font-semibold text-muted-foreground">
              <span>Creativity dial</span>
              <span className="text-accent-foreground">{state.creativity}/10</span>
            </div>
            <input
              type="range"
              min={1}
              max={10}
              value={state.creativity}
              onChange={(event) => updateField("creativity", Number(event.target.value))}
              className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full bg-secondary"
            />
            <div className="mt-2 text-xs text-muted-foreground">
              Lower scores emphasise rigour and constraint. Higher scores invite lateral exploration.
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Guardrails & success criteria</CardTitle>
          <CardDescription>Lock in constraints and evaluation signals so the AI delivers with precision.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <ListComposer
            label="Constraints"
            placeholder="Add a constraint or anti-goal"
            draft={constraintDraft}
            onDraftChange={setConstraintDraft}
            commit={() => {
              addListItem("constraints", constraintDraft);
              setConstraintDraft("");
            }}
            items={state.constraints}
            removeItem={(value) => removeListItem("constraints", value)}
            suggestions={constraintSuggestions}
          />

          <ListComposer
            label="Success criteria"
            placeholder="Define how you'll judge the AI response"
            draft={successDraft}
            onDraftChange={setSuccessDraft}
            commit={() => {
              addListItem("successCriteria", successDraft);
              setSuccessDraft("");
            }}
            items={state.successCriteria}
            removeItem={(value) => removeListItem("successCriteria", value)}
            suggestions={[
              "Response must provide a prioritized recommendation and justification.",
              "Highlight potential risks and mitigation tactics.",
              "Surface at least two contrarian or non-obvious angles."
            ]}
          />

          <ListComposer
            label="Advanced directives"
            placeholder="Add contrarian checks, self-critique, or style enforcements"
            draft={advancedDraft}
            onDraftChange={setAdvancedDraft}
            commit={() => {
              addListItem("advancedDirectives", advancedDraft);
              setAdvancedDraft("");
            }}
            items={state.advancedDirectives}
            removeItem={(value) => removeListItem("advancedDirectives", value)}
            suggestions={[
              "Include a reflection segment critiquing the response.",
              "Offer stretch questions that deepen exploration.",
              "Propose next prompt iterations based on blind spots."
            ]}
          />
        </CardContent>
      </Card>
    </div>
  );
}

interface ListComposerProps {
  label: string;
  placeholder: string;
  items: string[];
  draft: string;
  onDraftChange: (value: string) => void;
  commit: () => void;
  removeItem: (value: string) => void;
  suggestions?: string[];
}

function ListComposer({
  label,
  placeholder,
  items,
  draft,
  onDraftChange,
  commit,
  removeItem,
  suggestions = []
}: ListComposerProps) {
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between text-sm font-semibold text-muted-foreground">
        <span>{label}</span>
        <span className="text-xs text-muted-foreground/60">{items.length} added</span>
      </div>
      <div className="flex gap-2">
        <Input
          value={draft}
          placeholder={placeholder}
          onChange={(event) => onDraftChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit();
            }
          }}
        />
        <Button variant="accent" onClick={commit} className="shrink-0">
          Add
        </Button>
      </div>
      <AnimatePresence>
        {items.length > 0 && (
          <motion.ul layout className="flex flex-wrap gap-2">
            {items.map((item) => (
              <motion.li
                key={item}
                layout
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
              >
                <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 bg-accent/10 px-4 py-1 text-xs text-accent-foreground">
                  {item}
                  <button
                    className="rounded-full bg-accent/20 px-1.5 py-0.5 text-[10px] uppercase tracking-widest text-accent-foreground hover:bg-accent/40"
                    onClick={() => removeItem(item)}
                  >
                    Remove
                  </button>
                </span>
              </motion.li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
      {suggestions.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {suggestions.map((suggestion) => (
            <button
              key={suggestion}
              onClick={() => onDraftChange(suggestion)}
              className="rounded-full border border-border/60 px-3 py-1 text-xs text-muted-foreground transition hover:border-accent/60 hover:text-accent-foreground"
            >
              {suggestion}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface RightColumnProps {
  artifact: PromptArtifact | null;
  workflow: ReturnType<typeof craftWorkflow> | null;
  onCopy: () => void;
  onExport: () => void;
  onSave: () => void;
  copied: boolean;
}

function RightColumn({ artifact, workflow, onCopy, onExport, onSave, copied }: RightColumnProps) {
  return (
    <div className="space-y-6">
      <Card className="border-primary/40">
        <CardHeader className="gap-1">
          <CardTitle>Prompt Blueprint</CardTitle>
          <CardDescription>The system combines your inputs into a ready-to-run prompt.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="flex items-center gap-2">
            <Button onClick={onCopy} variant="accent" className="flex-1 gap-2">
              {copied ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy prompt"}
            </Button>
            <Button onClick={onExport} variant="outline" className="gap-2">
              <Download className="h-4 w-4" />
              Export
            </Button>
            <Button onClick={onSave} variant="ghost" className="gap-2">
              <History className="h-4 w-4" />
              Save
            </Button>
          </div>
          <div className="rounded-2xl border border-border/60 bg-background/70 p-4 text-sm leading-relaxed text-foreground shadow-inner">
            {artifact ? artifact.prompt : <PlaceholderPrompt />}
          </div>
          {artifact && (
            <div className="flex flex-wrap items-center gap-2">
              {artifact.highlights.map((highlight) => (
                <Badge key={highlight}>{highlight}</Badge>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {artifact && (
        <QualityPanel scorecard={artifact.scorecard} checkpoints={artifact.checkpoints} />
      )}
      {workflow && <WorkflowPanel workflow={workflow} />}
    </div>
  );
}

function PlaceholderPrompt() {
  return (
    <div className="space-y-3 text-muted-foreground">
      <p>Start by defining the objective, audience, and critical context. Your prompt will assemble here.</p>
      <ul className="space-y-2 text-xs">
        <li>• Layer in constraints and success criteria to strengthen guidance.</li>
        <li>• Dial the creativity slider to balance rigour with originality.</li>
        <li>• Save snapshots as you iterate to compare different prompt flavors.</li>
      </ul>
    </div>
  );
}

interface QualityPanelProps {
  scorecard: PromptArtifact["scorecard"];
  checkpoints: string[];
}

function QualityPanel({ scorecard, checkpoints }: QualityPanelProps) {
  const metrics = [
    { key: "clarity", label: "Clarity", value: scorecard.clarity },
    { key: "completeness", label: "Completeness", value: scorecard.completeness },
    { key: "specificity", label: "Specificity", value: scorecard.specificity },
    { key: "creativity", label: "Creativity Bias", value: scorecard.creativityBias }
  ];
  return (
    <Card>
      <CardHeader className="gap-2">
        <CardTitle>Quality Intelligence</CardTitle>
        <CardDescription>Live heuristics flag opportunities to sharpen the prompt.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2">
          {metrics.map((metric) => (
            <div key={metric.key} className="rounded-xl border border-border/60 bg-secondary/40 p-4 shadow-sm">
              <div className="flex items-center justify-between text-sm text-muted-foreground">
                <span>{metric.label}</span>
                <span className="font-semibold text-foreground">{metric.value}%</span>
              </div>
              <div className="mt-3 h-2 rounded-full bg-background/40">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-primary transition-all"
                  style={{ width: `${metric.value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
        {scorecard.riskFlags.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-destructive">Risks detected</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {scorecard.riskFlags.map((flag) => (
                <li key={flag} className="rounded-lg border border-destructive/40 bg-destructive/10 p-3">
                  {flag}
                </li>
              ))}
            </ul>
          </div>
        )}
        {scorecard.recommendations.length > 0 && (
          <div className="space-y-3">
            <h4 className="text-sm font-semibold text-foreground">Recommendations</h4>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {scorecard.recommendations.map((item) => (
                <li key={item} className="rounded-lg border border-border/60 bg-background/60 p-3">
                  {item}
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="space-y-3">
          <h4 className="text-sm font-semibold text-foreground">Review checkpoints</h4>
          <ul className="space-y-2 text-sm text-muted-foreground">
            {checkpoints.map((checkpoint) => (
              <li key={checkpoint} className="rounded-lg border border-border/60 bg-background/40 p-3">
                {checkpoint}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

interface WorkflowPanelProps {
  workflow: ReturnType<typeof craftWorkflow>;
}

function WorkflowPanel({ workflow }: WorkflowPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Prompt Workflow Coach</CardTitle>
        <CardDescription>Use this three-phase loop to iterate with intent.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-5">
        <div className="space-y-3">
          {workflow.phases.map((phase, index) => (
            <div key={phase.title} className="rounded-xl border border-border/60 bg-secondary/30 p-4">
              <span className="text-xs font-semibold uppercase tracking-widest text-accent">Phase {index + 1}</span>
              <h4 className="mt-2 text-base font-semibold">{phase.title}</h4>
              <p className="mt-1 text-sm text-muted-foreground">{phase.description}</p>
              <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
                {phase.keyQuestions.map((question) => (
                  <li key={question} className="flex gap-2">
                    <span className="text-accent">→</span>
                    <span>{question}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div>
          <h4 className="text-sm font-semibold">Coaching tips</h4>
          <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
            {workflow.coachingTips.map((tip) => (
              <li key={tip} className="rounded-lg border border-border/60 bg-background/50 p-3">
                {tip}
              </li>
            ))}
          </ul>
        </div>
      </CardContent>
    </Card>
  );
}

interface TemplateGalleryProps {
  selectedTemplate: PromptTemplate | null;
  loadTemplate: (template: PromptTemplate) => void;
}

function TemplateGallery({ selectedTemplate, loadTemplate }: TemplateGalleryProps) {
  return (
    <Card>
      <CardHeader className="gap-1">
        <CardTitle>Template Intelligence Vault</CardTitle>
        <CardDescription>Kickstart with elite prompt blueprints and tailor instantly.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2">
          {Array.from(new Set(PROMPT_TEMPLATES.map((template) => template.category))).map((category) => (
            <Badge key={category} variant="outline">
              {category}
            </Badge>
          ))}
        </div>
        <div className="space-y-4">
          {PROMPT_TEMPLATES.map((template) => {
            const isActive = selectedTemplate?.id === template.id;
            return (
              <div
                key={template.id}
                className={cn(
                  "rounded-2xl border border-border/50 bg-secondary/30 p-5 transition hover:border-accent/60",
                  isActive && "border-accent/80 bg-accent/15 text-accent-foreground shadow-glow"
                )}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h4 className="text-base font-semibold">{template.title}</h4>
                    <p className="mt-1 text-sm text-muted-foreground">{template.description}</p>
                  </div>
                  <Button variant={isActive ? "accent" : "outline"} onClick={() => loadTemplate(template)}>
                    {isActive ? "Loaded" : "Use template"}
                  </Button>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  {template.tags.map((tag) => (
                    <Badge key={tag} variant="outline" className="text-xs">
                      {tag}
                    </Badge>
                  ))}
                </div>
                <details className="mt-3 rounded-xl border border-border/40 bg-background/40 p-4">
                  <summary className="cursor-pointer text-sm font-semibold text-foreground">Structure & sample</summary>
                  <div className="mt-3 space-y-2 text-sm text-muted-foreground">
                    <div>
                      <span className="text-xs uppercase text-muted-foreground/80">Structure cues</span>
                      <ul className="mt-1 space-y-1">
                        {template.structure.map((item) => (
                          <li key={item}>• {item}</li>
                        ))}
                      </ul>
                    </div>
                    <div>
                      <span className="text-xs uppercase text-muted-foreground/80">Sample starter</span>
                      <pre className="mt-1 whitespace-pre-wrap rounded-lg bg-background/60 p-3 text-[13px] text-muted-foreground">
                        {template.sample}
                      </pre>
                    </div>
                  </div>
                </details>
              </div>
            );
          })}
        </div>
      </CardContent>
    </Card>
  );
}

interface HistoryPanelProps {
  entries: Array<PromptArtifact & { savedAt: number; id: string }>;
  hydrate: (id: string) => void;
}

function HistoryPanel({ entries, hydrate }: HistoryPanelProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Iteration History</CardTitle>
        <CardDescription>Return to previous snapshots and remix instantly.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {entries.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border/60 bg-background/30 p-8 text-center text-sm text-muted-foreground">
            Saved prompts appear here. Capture snapshots as you explore different angles.
          </div>
        ) : (
          <div className="space-y-3">
            {entries.map((entry) => (
              <button
                key={entry.id}
                onClick={() => hydrate(entry.id)}
                className="w-full rounded-2xl border border-border/60 bg-secondary/30 p-5 text-left transition hover:border-accent/60 hover:bg-accent/15 hover:text-accent-foreground"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-base font-semibold">{entry.title}</h4>
                    <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">{entry.prompt}</p>
                  </div>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">
                    {formatDistanceToNow(entry.savedAt, { addSuffix: true })}
                  </span>
                </div>
              </button>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
