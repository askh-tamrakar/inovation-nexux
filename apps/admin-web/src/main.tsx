import "./style.css";
import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Project } from "@nexus/contracts";
import type { ReviewNote } from "@nexus/contracts";
import { photos, type MediaRecord } from "@nexus/contracts/media";
import { ContentEditor } from "./project-content";
import { Wall } from "./wall";
import { Management, ImageEditor } from "./management";
type Row = {
  id: string;
  data: Project & MediaRecord;
  stage: string;
  version: number;
  notes?: ReviewNote[];
};
const blank: Project = {
  title: "",
  summary: "",
  category: "",
  year: new Date().getFullYear(),
  technology: "",
  status: "Active research",
};
function Dashboard() {
  const [rows, show] = useState<Row[]>([]),
    [message, notify] = useState("Loading workspace…"),
    [role, identify] = useState(""),
    [draft, change] = useState<Project>(blank),
    [editing, edit] = useState<Row | null>(null);
  async function refresh() {
    const r = await fetch("/api/projects");
    if (!r.ok)
      throw Error("An authorized institutional Access session is required.");
    const data = await r.json();
    show(data.projects);
    identify(data.user.role);
    notify("");
  }
  useEffect(() => {
    refresh().catch((e) => notify(e.message));
  }, []);
  async function send(path: string, body: unknown) {
    try {
      const r = await fetch("/api/projects" + path, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!r.ok) throw Error((await r.json()).error);
      await refresh();
      change(blank);
      edit(null);
    } catch (e) {
      notify(String(e));
    }
  }
  return (
    <main>
      <p>INNOVATION NEXUS</p>
      <h1>Editorial workspace</h1>
      <p role="status">{message}</p>
      {role && (
        <>
          <p>{role}</p>
          {role === "SUPER_ADMIN" && (
            <>
              <Management projects={rows} notify={notify} />
              <Wall />
            </>
          )}
          {role !== "REVIEWER" && (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(
                  editing ? "/" + editing.id + "/edit" : "",
                  editing ? { version: editing.version, data: draft } : draft,
                );
              }}
            >
              <h2>{editing ? "Edit revision" : "Create a draft"}</h2>
              {(
                [
                  "title",
                  "summary",
                  "category",
                  "technology",
                  "team",
                  "achievement",
                ] as const
              ).map((k) => (
                <label key={k}>
                  {k}
                  <input
                    required={["title", "summary", "category"].includes(k)}
                    value={draft[k] ?? ""}
                    onChange={(e) => change({ ...draft, [k]: e.target.value })}
                  />
                </label>
              ))}
              <label>
                Year
                <input
                  type="number"
                  min="2000"
                  max="2100"
                  value={draft.year}
                  onChange={(e) =>
                    change({ ...draft, year: Number(e.target.value) })
                  }
                />
              </label>
              <label>
                Status
                <select
                  value={draft.status}
                  onChange={(e) =>
                    change({
                      ...draft,
                      status: e.target.value as Project["status"],
                    })
                  }
                >
                  <option>Active research</option>
                  <option>Completed</option>
                </select>
              </label>
              <ContentEditor draft={draft} change={change} />
              <button>Save draft</button>
            </form>
          )}
          <h2>Assigned innovations</h2>
          {rows.map((r) => (
            <article key={r.id}>
              <h3>{r.data.title}</h3>
              <p>
                {r.stage} · Revision {r.version}
              </p>
              {["Draft", "Published"].includes(r.stage) &&
                role !== "REVIEWER" && (
                  <button
                    onClick={() => {
                      edit(r);
                      const {
                        title,
                        summary,
                        category,
                        technology,
                        year,
                        status,
                        team,
                        achievement,
                      } = r.data;
                      change({
                        documentation: r.data.documentation,
                        timeline: r.data.timeline,
                        title,
                        summary,
                        category,
                        technology,
                        year,
                        status,
                        team,
                        achievement,
                      });
                    }}
                  >
                    Edit
                  </button>
                )}
              {r.stage === "Draft" && role !== "REVIEWER" && (
                <ImageEditor
                  save={(action, body) =>
                    send("/" + r.id + "/" + action, {
                      version: r.version,
                      ...body,
                    })
                  }
                  notify={notify}
                />
              )}
              <details>
                <summary>Revision content</summary>
                <p>{r.data.summary}</p>
                {r.data.documentation?.map((s, i) => (
                  <div key={i}>
                    <h4>{s.heading}</h4>
                    <p style={{ whiteSpace: "pre-wrap" }}>{s.body}</p>
                  </div>
                ))}
                <ol>
                  {r.data.timeline?.map((m, i) => (
                    <li key={i}>
                      <time>{m.date}</time> · {m.title} {m.description}
                    </li>
                  ))}
                </ol>
                {photos(r.data).map((photo) => (
                  <figure key={photo.key}>
                    <img
                      loading="lazy"
                      width="220"
                      src={"/api/images/" + photo.key}
                      alt={photo.alt}
                    />
                    <figcaption>{photo.alt}</figcaption>
                    {r.stage === "Draft" && role !== "REVIEWER" && (
                      <button
                        onClick={() =>
                          send("/" + r.id + "/remove-image", {
                            version: r.version,
                            key: photo.key,
                          })
                        }
                      >
                        Remove {photo.alt}
                      </button>
                    )}
                  </figure>
                ))}
              </details>
              {!!r.notes?.length && (
                <>
                  <h4>Review history</h4>
                  <ol>
                    {r.notes.map((note) => (
                      <li key={note.version}>
                        <strong>{note.decision}</strong> · Revision{" "}
                        {note.version} · {note.author}
                        <p>{note.message}</p>
                      </li>
                    ))}
                  </ol>
                </>
              )}
              {r.stage === "Review" && role !== "STUDENT_EDITOR" && (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const message = new FormData(e.currentTarget).get(
                      "message",
                    );
                    const action =
                      (
                        (e.nativeEvent as SubmitEvent)
                          .submitter as HTMLButtonElement
                      )?.value ?? "feedback";
                    void send("/" + r.id + "/" + action, {
                      version: r.version,
                      message,
                    });
                  }}
                >
                  <label>
                    Review feedback
                    <textarea name="message" maxLength={2000} />
                  </label>
                  <button value="feedback">Leave comment</button>
                  <button value="return">Request changes</button>
                  <button value="approve">Approve revision</button>
                </form>
              )}
              {(r.stage === "Draft" && role !== "REVIEWER"
                ? ["submit"]
                : r.stage === "Approved" &&
                    ["SUPER_ADMIN", "FACULTY_ADMIN"].includes(role)
                  ? ["publish"]
                  : []
              ).map((a) => (
                <button
                  key={a}
                  onClick={() =>
                    send("/" + r.id + "/" + a, { version: r.version })
                  }
                >
                  {a}
                </button>
              ))}
            </article>
          ))}
        </>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Dashboard />);
