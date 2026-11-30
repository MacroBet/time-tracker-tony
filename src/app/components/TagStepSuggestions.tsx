"use client";

import { useEffect, useRef, useState } from "react";
import { Sparkles } from "lucide-react";
import { apiRequest } from "@/lib/api-client";
import type { ChecksheetRequirement } from "@/lib/checksheets";
import type { Level } from "@/lib/commissioning";
import {
  makeTagDraftSteps,
  tagStepSource,
  type TagStepSuggestion,
} from "@/lib/tag-step-suggestions";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

export function TagStepSuggestions({
  projectId,
  level,
  busy,
  remaining = 500,
  onAccept,
}: {
  projectId: string;
  level: Level;
  busy: boolean;
  remaining?: number;
  onAccept: (steps: ChecksheetRequirement[]) => void;
}) {
  const [opened, setOpened] = useState(false);
  const [aiReady, setAiReady] = useState<boolean | null>(null);
  const [sourceName, setSourceName] = useState("");
  const [notes, setNotes] = useState("");
  const [suggestions, setSuggestions] = useState<TagStepSuggestion[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [waiting, setWaiting] = useState(false);
  const [message, setMessage] = useState("");
  const pending = useRef<AbortController | null>(null);
  const endpoint =
    "/api/projects/" + encodeURIComponent(projectId) + "/setup-draft";
  useEffect(() => {
    if (!opened) return;
    const controller = new AbortController();
    apiRequest<{ ready: boolean }>(endpoint, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) setAiReady(result.ready);
      })
      .catch(() => {
        if (!controller.signal.aborted) setAiReady(false);
      });
    return () => {
      controller.abort();
      pending.current?.abort();
    };
  }, [opened, endpoint]);
  function invalidate() {
    setSuggestions([]);
    setSelected(new Set());
    setMessage("");
  }
  async function prepare(ai: boolean) {
    if (pending.current || busy) return;
    invalidate();
    const controller = new AbortController();
    pending.current = controller;
    setWaiting(true);
    try {
      let rows: TagStepSuggestion[];
      if (ai) {
        const result = await apiRequest<{ suggestions: TagStepSuggestion[] }>(
          endpoint,
          {
            method: "POST",
            body: JSON.stringify({
              kind: "tag-steps",
              level,
              sourceName,
              notes,
            }),
            signal: controller.signal,
          },
        );
        rows = result.suggestions;
      } else {
        const lines = notes
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean);
        rows = tagStepSource(notes, lines);
      }
      if (!controller.signal.aborted) {
        setSuggestions(rows);
        setSelected(new Set(rows.map((_, index) => index)));
        if (!rows.length)
          setMessage(
            "No checks were identified. Add a source line describing a specific check.",
          );
      }
    } catch (error) {
      if (!controller.signal.aborted)
        setMessage(
          error instanceof Error
            ? error.message
            : "Try reviewing the source lines manually.",
        );
    } finally {
      pending.current = null;
      setWaiting(false);
    }
  }
  const disabled = busy || waiting;
  const invalid = !sourceName.trim() || notes.trim().length < 3;
  function accept() {
    if (disabled || !selected.size || selected.size > remaining) return;
    onAccept(
      makeTagDraftSteps(
        sourceName,
        suggestions.filter((_, index) => selected.has(index)),
      ),
    );
    invalidate();
    setNotes("");
    setSourceName("");
    setMessage(
      "Selected steps added to the local draft. Review their roles and applicability before saving.",
    );
  }
  return (
    <details
      className="rounded-xl border bg-white px-4"
      onToggle={(e) => setOpened(e.currentTarget.open)}
    >
      <summary className="min-h-12 cursor-pointer content-center text-sm font-semibold">
        Suggest steps from a document
      </summary>
      {opened && (
        <div className="space-y-4 border-t py-4">
          <p className="max-w-prose text-sm text-slate-600">
            Paste the relevant lines for {level}. Each proposed step keeps its
            source and excerpt for review.
          </p>
          <fieldset disabled={disabled} className="space-y-3">
            <label className="block text-sm">
              Document or note name
              <Input
                value={sourceName}
                onChange={(e) => {
                  setSourceName(e.target.value);
                  invalidate();
                }}
                maxLength={120}
                placeholder="Inspection procedure, revision 2"
              />
            </label>
            <label className="block text-sm">
              Source text
              <Textarea
                value={notes}
                onChange={(e) => {
                  setNotes(e.target.value);
                  invalidate();
                }}
                maxLength={3000}
                rows={4}
                placeholder="Paste up to 3,000 characters. Use a separate line for each check."
              />
            </label>
          </fieldset>
          <div className="flex flex-wrap gap-2">
            {aiReady && (
              <Button
                type="button"
                variant="outline"
                disabled={disabled || invalid}
                onClick={() => void prepare(true)}
              >
                <Sparkles />
                {waiting ? "Preparing…" : "Suggest steps with AI"}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={disabled || invalid}
              onClick={() => void prepare(false)}
            >
              Review source lines manually
            </Button>
          </div>
          {aiReady === false && (
            <p className="text-xs text-slate-600">
              AI suggestions are unavailable. You can select the source lines
              manually.
            </p>
          )}
          {suggestions.length > 0 && (
            <div className="space-y-3">
              <h4 className="font-semibold">Review proposed steps</h4>
              <p className="text-sm text-slate-600">
                Selected steps enter your local draft as optional. Assign roles
                and set requirements in the editor.
              </p>
              <ul className="divide-y border-y">
                {suggestions.map((row, index) => (
                  <li key={row.line + ":" + row.excerpt}>
                    <label className="flex min-h-12 items-start gap-3 py-3 text-sm">
                      <input
                        className="mt-1 size-4 shrink-0"
                        type="checkbox"
                        disabled={disabled}
                        checked={selected.has(index)}
                        onChange={() => {
                          const next = new Set(selected);
                          if (next.has(index)) next.delete(index);
                          else next.add(index);
                          setSelected(next);
                        }}
                      />
                      <span className="min-w-0 break-words">
                        <span className="block">{row.excerpt}</span>
                        <span className="text-xs text-slate-600">
                          {sourceName} · line {row.line}
                        </span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
              {selected.size > remaining && (
                <p role="alert" className="text-sm text-amber-900">
                  Your draft has room for {remaining} more steps.
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  disabled={
                    disabled || !selected.size || selected.size > remaining
                  }
                  onClick={accept}
                >
                  Add selected steps to draft
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  disabled={disabled}
                  onClick={invalidate}
                >
                  Discard suggestions
                </Button>
              </div>
            </div>
          )}
          {message && (
            <p role="status" className="text-sm text-slate-700">
              {message}
            </p>
          )}
        </div>
      )}
    </details>
  );
}
