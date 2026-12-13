const origin = new URL(process.argv[2]).origin;
for (let number = 1; number <= 20; number++) {
  const slot = String(number).padStart(2, "0");
  const response = await fetch(origin + "/q/" + slot, {
    redirect: "manual",
    signal: AbortSignal.timeout(15000),
  });
  if (response.status === 200 && (await response.text()).includes("Innovation Wall · Slot " + slot)) {
    console.log(slot, "available, unassigned or archived");
    continue;
  }
  if (response.status === 302) {
    const target = new URL(response.headers.get("location") || "/", origin);
    if (target.origin === origin && /^\/p\/IN-[A-Z0-9-]+$/.test(target.pathname) && target.searchParams.get("via") === "qr") {
      const id = target.pathname.slice(3);
      const exhibit = await fetch(origin + "/api/innovations/" + id, {signal: AbortSignal.timeout(15000)});
      const record = exhibit.ok && await exhibit.json();
      if (record.id === id && !record.archived) {
        console.log(slot, "assigned", id);
        continue;
      }
    }
  }
  throw new Error("Unexpected wall response for slot " + slot + " (HTTP " + response.status + ")");
}
