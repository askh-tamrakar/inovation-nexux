import React, { useEffect, useState } from "react";
type Notify = (message: string) => void;
async function request(path: string, body?: unknown) {
  const response = await fetch(
    "/api/" + path,
    body === undefined
      ? {}
      : {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
  );
  const result = await response.json();
  if (!response.ok) throw Error(result.error || "Request failed");
  return result;
}
export function Management({
  projects,
  notify,
}: {
  projects: { id: string; data: { title: string } }[];
  notify: Notify;
}) {
  const [accounts, setAccounts] = useState<
    { email: string; role: string; enabled: number }[]
  >([]);
  const [views, setViews] = useState<
    { day: string; project_id: string; views: number; qr: number }[]
  >([]);
  const reload = () => request("admins").then(setAccounts);
  useEffect(() => {
    Promise.all([reload(), request("analytics").then(setViews)]).catch((e) =>
      notify(e.message),
    );
  }, [notify]);
  return (
    <details>
      <summary>Department administration</summary>
      <h2>Access accounts</h2>
      <ul>
        {accounts.map((a) => (
          <li key={a.email}>
            {a.email} · {a.role} · {a.enabled ? "Enabled" : "Disabled"}
          </li>
        ))}
      </ul>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            await request("admins", {
              email: f.get("email"),
              role: f.get("role"),
              enabled: f.get("enabled") === "on",
            });
            await reload();
            notify("Account saved");
          } catch (error) {
            notify(String(error));
          }
        }}
      >
        <label>
          Institutional email
          <input name="email" type="email" required />
        </label>
        <label>
          Role
          <select name="role">
            {["REVIEWER", "STUDENT_EDITOR", "FACULTY_ADMIN", "SUPER_ADMIN"].map(
              (r) => (
                <option key={r}>{r}</option>
              ),
            )}
          </select>
        </label>
        <label>
          <input type="checkbox" name="enabled" defaultChecked />
          Enable account
        </label>
        <button>Save account</button>
      </form>
      <h2>Exhibition visibility</h2>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          try {
            await request(
              "exhibits/" + f.get("project") + "/" + f.get("action"),
              {},
            );
            notify("Visibility updated");
          } catch (error) {
            notify(String(error));
          }
        }}
      >
        <label>
          Project
          <select name="project" required>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.data.title}
              </option>
            ))}
          </select>
        </label>
        <label>
          Visibility action
          <select name="action">
            <option>archive</option>
            <option>restore</option>
          </select>
        </label>
        <button>Apply visibility</button>
      </form>
      <h2>Traffic in the last 30 days</h2>
      {views.length ? (
        <table>
          <thead>
            <tr>
              {["Date", "Project", "Views", "QR referrals"].map((x) => (
                <th key={x}>{x}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {views.map((v) => (
              <tr key={v.day + v.project_id}>
                <td>{v.day}</td>
                <td>{v.project_id}</td>
                <td>{v.views}</td>
                <td>{v.qr}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <p>No recorded project views.</p>
      )}
    </details>
  );
}
export function ImageEditor({
  save,
  notify,
}: {
  save: (action: string, data: object) => Promise<void>;
  notify: Notify;
}) {
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          file = f.get("file");
        if (!(file instanceof File) || file.size > 2097152) {
          notify("Choose a WebP image under 2 MiB");
          return;
        }
        const reader = new FileReader();
        reader.onerror = () => notify("Image could not be read");
        reader.onload = () =>
          void save("add-image", {
            alt: f.get("alt"),
            content: String(reader.result).split(",")[1],
          });
        reader.readAsDataURL(file);
      }}
    >
      <label>
        Project image (WebP)
        <input name="file" type="file" accept="image/webp" required />
      </label>
      <label>
        Image description
        <input name="alt" required maxLength={300} />
      </label>
      <button>Add to gallery</button>
    </form>
  );
}
