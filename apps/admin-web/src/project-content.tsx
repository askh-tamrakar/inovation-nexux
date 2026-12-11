import React from "react";
import type { Project } from "@nexus/contracts";

export function ContentEditor({
  draft,
  change,
}: {
  draft: Project;
  change: (draft: Project) => void;
}) {
  const sections = draft.documentation ?? [],
    milestones = draft.timeline ?? [];
  return (
    <>
      <fieldset>
        <legend>Technical documentation</legend>
        {sections.map((section, i) => (
          <fieldset key={i}>
            <legend>Section {i + 1}</legend>
            <label>
              Heading
              <input
                required
                maxLength={120}
                value={section.heading}
                onChange={(e) =>
                  change({
                    ...draft,
                    documentation: sections.map((s, n) =>
                      n === i ? { ...s, heading: e.target.value } : s,
                    ),
                  })
                }
              />
            </label>
            <label>
              Technical details
              <textarea
                required
                maxLength={6000}
                value={section.body}
                onChange={(e) =>
                  change({
                    ...draft,
                    documentation: sections.map((s, n) =>
                      n === i ? { ...s, body: e.target.value } : s,
                    ),
                  })
                }
              />
            </label>
            <button
              type="button"
              onClick={() =>
                change({
                  ...draft,
                  documentation: sections.filter((_, n) => n !== i),
                })
              }
            >
              Remove section {i + 1}
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={sections.length >= 12}
          onClick={() =>
            change({
              ...draft,
              documentation: [...sections, { heading: "", body: "" }],
            })
          }
        >
          Add documentation section
        </button>
      </fieldset>
      <fieldset>
        <legend>Project timeline</legend>
        {milestones.map((m, i) => (
          <fieldset key={i}>
            <legend>Milestone {i + 1}</legend>
            {(["date", "title", "description"] as const).map((k) => (
              <label key={k}>
                Milestone {k}
                <input
                  type={k === "date" ? "date" : "text"}
                  required={k !== "description"}
                  maxLength={k === "title" ? 150 : 1200}
                  value={m[k]}
                  onChange={(e) =>
                    change({
                      ...draft,
                      timeline: milestones.map((item, n) =>
                        n === i ? { ...item, [k]: e.target.value } : item,
                      ),
                    })
                  }
                />
              </label>
            ))}
            <button
              type="button"
              onClick={() =>
                change({
                  ...draft,
                  timeline: milestones.filter((_, n) => n !== i),
                })
              }
            >
              Remove milestone {i + 1}
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          disabled={milestones.length >= 40}
          onClick={() =>
            change({
              ...draft,
              timeline: [
                ...milestones,
                { date: "", title: "", description: "" },
              ],
            })
          }
        >
          Add milestone
        </button>
      </fieldset>
    </>
  );
}
