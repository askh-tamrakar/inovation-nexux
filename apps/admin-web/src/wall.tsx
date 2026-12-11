import React, { useState } from "react";
type Slot = {
  number: number;
  version: number;
  project_id: string | null;
  archived: number | null;
};
type WallData = {
  origin: string;
  slots: Slot[];
  projects: { id: string; title: string }[];
};
async function request(suffix: string, body?: object) {
  const response = await fetch(
    "/api/wall" + suffix,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Wall request failed");
  return data;
}
async function download(url: string, label: string) {
  const QR = await import("qrcode");
  const svg = await QR.toString(url, {
    type: "svg",
    margin: 4,
    errorCorrectionLevel: "Q",
  });
  const href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  const link = document.createElement("a");
  link.href = href;
  link.download = "innovation-wall-" + label + ".svg";
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}
export function Wall() {
  const [data, setData] = useState<WallData | null>(null),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const pendingCreation = React.useRef<string | null>(null);
  async function load() {
    setData(await request(""));
  }
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await work();
    } catch (error) {
      setMessage(String(error));
    } finally {
      setBusy(false);
    }
  }
  return (
    <details
      onToggle={(e) => {
        if (e.currentTarget.open && !data && !busy) void run(load);
      }}
    >
      <summary>Wall QR management</summary>
      <p role="status">{message}</p>
      <button disabled={busy} onClick={() => run(load)}>
        Refresh wall slots
      </button>
      {data && (
        <>
          <button
            disabled={busy}
            onClick={() =>
              run(async () => {
                pendingCreation.current ??= crypto.randomUUID();
                const added = await request("", {
                  requestId: pendingCreation.current,
                });
                await load();
                pendingCreation.current = null;
                setMessage("Added wall slot " + added.number);
              })
            }
          >
            Add wall slot
          </button>
          {data.slots.map((slot) => {
            const label = String(slot.number).padStart(2, "0"),
              path = "/q/" + label;
            const url = data.origin ? new URL(path, data.origin).href : "";
            return (
              <form
                key={slot.number + "-" + slot.version}
                onSubmit={(e) => {
                  e.preventDefault();
                  const projectId =
                    new FormData(e.currentTarget).get("project") || null;
                  void run(async () => {
                    await request("/" + slot.number, {
                      projectId,
                      version: slot.version,
                    });
                    await load();
                    setMessage("Saved wall slot " + label);
                  });
                }}
              >
                <h3>Wall slot {label}</h3>
                {url && <a href={url}>{url}</a>}
                <label>
                  Project for slot {label}
                  <select name="project" defaultValue={slot.project_id || ""}>
                    <option value="">Unassigned</option>
                    {slot.archived === 1 && (
                      <option disabled value={slot.project_id!}>
                        Archived project · {slot.project_id}
                      </option>
                    )}
                    {data.projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title} · {p.id}
                      </option>
                    ))}
                  </select>
                </label>
                <button disabled={busy}>Save assignment</button>
                <button
                  type="button"
                  disabled={!url || busy}
                  onClick={() => run(() => download(url, label))}
                >
                  Download SVG
                </button>
              </form>
            );
          })}
        </>
      )}
    </details>
  );
}
