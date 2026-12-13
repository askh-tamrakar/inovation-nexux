import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { Exhibit } from "@nexus/contracts";
import { photos } from "@nexus/contracts/media";
import { Coverflow3D, HeroFloating3D, TiltCard } from "./components/Scene3D";
import "./style.css";

const TRACKS = [
  "Artificial Intelligence",
  "IoT & Embedded",
  "Cloud & Edge",
  "Cybersecurity",
  "Robotics",
  "Data Science",
  "Web Systems",
  "Computer Vision",
];

function Exhibition() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [rows, setRows] = useState<Exhibit[]>([]),
    [state, setState] = useState("Loading exhibition…"),
    [query, search] = useState(""),
    [category, filter] = useState("");
  const id = location.pathname.match(/^\/p\/([^/]+)\/?$/)?.[1];

  useEffect(() => {
    fetch("/api/innovations" + (id ? "/" + encodeURIComponent(id) : ""))
      .then(async (r) => {
        if (!r.ok)
          throw Error(
            r.status === 404 ? "Project unavailable" : "Exhibition unavailable",
          );
        const data = await r.json();
        if (id && !data.archived)
          void fetch(
            "/api/views/" +
              encodeURIComponent(id) +
              (new URLSearchParams(location.search).get("via") === "qr"
                ? "?via=qr"
                : ""),
            { method: "POST" },
          ).catch(() => {});
        setRows(id ? [data] : data);
        setState("");
      })
      .catch((e) => setState(e.message));
  }, [id]);

  const categories = [...new Set(rows.map((p) => p.category))];
  const directory =
    location.pathname === "/teams"
      ? "team"
      : location.pathname === "/achievements"
        ? "achievement"
        : null;
  const results = rows.filter(
    (p) =>
      (!category || p.category === category) &&
      [p.title, p.summary, p.technology, p.id, String(p.year), p.status]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );

  return (
    <>
      <div className="topbarWrap">
        <header>
          <a className="brand" href="/">
            <span className="brandMark" aria-hidden="true">
              ◈
            </span>
            <span>Innovation Nexus</span>
          </a>
          <button
            type="button"
            className="menuToggle"
            aria-label={menuOpen ? "Close navigation" : "Open navigation"}
            aria-controls="site-navigation"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            <span />
            <span />
          </button>
          <nav
            id="site-navigation"
            className={menuOpen ? "isOpen" : ""}
            onClick={() => setMenuOpen(false)}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                setMenuOpen(false);
                document
                  .querySelector<HTMLButtonElement>(".menuToggle")
                  ?.focus();
              }
            }}
          >
            <a href="/#collection">Innovations</a>
            <a
              href="/teams"
              aria-current={directory === "team" ? "page" : undefined}
            >
              Teams
            </a>
            <a
              href="/achievements"
              aria-current={directory === "achievement" ? "page" : undefined}
            >
              Achievements
            </a>
            <a href="/#department">Department</a>
          </nav>
          <a className="navCta" href="/#collection">
            Explore wall
          </a>
        </header>
      </div>

      <main className="shell">
        {directory ? (
          <section className="sectionBlock">
            <div className="centerHead">
              <span className="eyebrow">◈ Directory</span>
              <h1>{directory === "team" ? "Teams" : "Achievements"}</h1>
              <p role="status">
                {state ||
                  (rows.some((p) => p[directory])
                    ? ""
                    : "No published entries yet.")}
              </p>
            </div>
            <div className="grid" style={{ marginTop: 36 }}>
              {rows
                .filter((p) => p[directory])
                .map((p) => (
                  <TiltCard key={p.id}>
                    <article className="card">
                      <div>
                        <div className="cardTop">
                          <span className="tag">{p.category}</span>
                          <span className="yearTag">{p.year}</span>
                        </div>
                        <h3>
                          <a href={"/p/" + p.id}>{p.title} ↗</a>
                        </h3>
                        <p>{p[directory]}</p>
                      </div>
                      <div className="cardFoot">
                        <span>{p.id}</span>
                      </div>
                    </article>
                  </TiltCard>
                ))}
            </div>
          </section>
        ) : id ? (
          <section className="sectionBlock">
            <a className="button ghost" href="/">
              ← Exhibition
            </a>
            <div className="detailBox">
              <span className="eyebrow">◈ {id}</span>
              <h1>{rows[0]?.title || state}</h1>
              {rows[0] && (
                <>
                  <p style={{ maxWidth: 680 }}>{rows[0].summary}</p>
                  {!rows[0].archived && (
                    <>
                      <div className="chipRow">
                        <span className="tag">{rows[0].category}</span>
                        <span className="tag">{rows[0].year}</span>
                        <span className="tag">{rows[0].status}</span>
                      </div>

                      <h2>Technology</h2>
                      <p>{rows[0].technology}</p>

                      {!!rows[0].documentation?.length && (
                        <>
                          <h2 style={{ marginTop: 32 }}>
                            Technical documentation
                          </h2>
                          <div className="grid" style={{ marginTop: 16 }}>
                            {rows[0].documentation.map((section, i) => (
                              <TiltCard key={i}>
                                <article className="card">
                                  <h3>{section.heading}</h3>
                                  <p style={{ whiteSpace: "pre-wrap" }}>
                                    {section.body}
                                  </p>
                                </article>
                              </TiltCard>
                            ))}
                          </div>
                        </>
                      )}

                      {!!rows[0].timeline?.length && (
                        <>
                          <h2 style={{ marginTop: 32 }}>Project timeline</h2>
                          <ol className="timelineList">
                            {rows[0].timeline.map((m, i) => (
                              <li key={i}>
                                <time dateTime={m.date}>{m.date}</time>
                                <h3>{m.title}</h3>
                                <p>{m.description}</p>
                              </li>
                            ))}
                          </ol>
                        </>
                      )}

                      {!!photos(rows[0]).length && (
                        <>
                          <h2 style={{ marginTop: 32 }}>Project gallery</h2>
                          <div className="grid" style={{ marginTop: 16 }}>
                            {photos(rows[0]).map((photo) => (
                              <TiltCard key={photo.key}>
                                <figure className="galleryFigure">
                                  <img
                                    loading="lazy"
                                    src={"/api/images/" + photo.key}
                                    alt={photo.alt}
                                  />
                                  <figcaption>{photo.alt}</figcaption>
                                </figure>
                              </TiltCard>
                            ))}
                          </div>
                        </>
                      )}

                      {rows[0].team && (
                        <p>
                          <strong>Team:</strong> {rows[0].team}
                        </p>
                      )}
                      {rows[0].achievement && (
                        <p>
                          <strong>Achievement:</strong> {rows[0].achievement}
                        </p>
                      )}
                    </>
                  )}
                </>
              )}
            </div>
          </section>
        ) : (
          <>
            {/* 1. Centered Hero with Floating 3D Tiles */}
            <section className="heroSection">
              <HeroFloating3D />
              <div className="heroInner">
                <div className="eyebrow">
                  <span>✦</span>
                  <span>Department of CSE · ADINA</span>
                </div>
                <h1>
                  Innovation Nexus,
                  <br />
                  built for real impact
                </h1>
                <p className="heroLead">
                  Where Ideas Evolve into Reality. Explore the research and
                  engineering projects of the Department of Computer Science
                  &amp; Engineering.
                </p>
                <div className="ctaRow">
                  <a className="button" href="#collection">
                    Explore innovations
                  </a>
                  <a className="button ghost" href="/teams">
                    View teams
                  </a>
                </div>
              </div>
            </section>

            {/* 2. Infinite Track Marquee */}
            <section className="marqueeSection" aria-label="Research tracks">
              <p className="marqueeCaption">
                Showcasing student &amp; faculty engineering across domains like
              </p>
              <div className="marqueeTrack">
                {[...TRACKS, ...TRACKS].map((t, i) => (
                  <span key={i} className="marqueeItem">
                    <span>◈</span>
                    <span>{t}</span>
                  </span>
                ))}
              </div>
            </section>

            {/* 3. 3-Column Research Pillars */}
            <section className="sectionBlock">
              <div className="centerHead">
                <h2>Engineering projects that create meaningful impact</h2>
                <p>
                  From early prototypes to peer-reviewed departmental exhibits,
                  built with clarity and permanent documentation.
                </p>
              </div>
              <div className="pillarsGrid">
                <div className="pillarCol">
                  <div>
                    <h3>Research</h3>
                    <ul className="pillarList">
                      <li>
                        <span className="checkCircle">✓</span> Problem discovery
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Literature review
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Faculty
                        mentorship
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Live validation
                      </li>
                    </ul>
                  </div>
                  <div className="pillarIcon3d iconCoral" aria-hidden="true">
                    <img src="/gradia/research.png" alt="" loading="lazy" />
                  </div>
                </div>

                <div className="pillarCol">
                  <div>
                    <h3>3D &amp; Hardware</h3>
                    <ul className="pillarList">
                      <li>
                        <span className="checkCircle">✓</span> IoT prototypes
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Robotics systems
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Sensor telemetry
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Poster QR links
                      </li>
                    </ul>
                  </div>
                  <div className="pillarIcon3d iconCyan" aria-hidden="true">
                    <img src="/gradia/hardware.png" alt="" loading="lazy" />
                  </div>
                </div>

                <div className="pillarCol">
                  <div>
                    <h3>Software &amp; AI</h3>
                    <ul className="pillarList">
                      <li>
                        <span className="checkCircle">✓</span> Full-stack apps
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Applied ML models
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Cloud Workers
                      </li>
                      <li>
                        <span className="checkCircle">✓</span> Open records
                      </li>
                    </ul>
                  </div>
                  <div className="pillarIcon3d iconViolet" aria-hidden="true">
                    <img src="/gradia/software.png" alt="" loading="lazy" />
                  </div>
                </div>
              </div>
            </section>

            {/* 4. Interactive 3D Coverflow Carousel */}
            <section className="sectionBlock">
              <div className="centerHead">
                <h2>Immersive 3D Showcase</h2>
                <p>
                  A curated 3D reel of departmental projects, prototypes, and
                  published exhibits.
                </p>
              </div>
              <Coverflow3D projects={rows} />
            </section>

            {/* 5. 2-Column Department / Mission Cards */}
            <section id="department" className="sectionBlock">
              <div className="centerHead">
                <span className="eyebrow">About</span>
                <h2>CSE / CSE (AI) Studio</h2>
                <p>
                  The digital exhibition connects projects on the departmental
                  Innovation Wall with permanent records of student and faculty
                  work.
                </p>
              </div>
              <div className="aboutGrid">
                <TiltCard>
                  <div className="aboutCard">
                    <div>
                      <div className="aboutLabel">Our mission</div>
                      <h3>Build with intention</h3>
                      <ul className="pillarList">
                        <li>
                          <span className="checkCircle">✓</span> Permanent
                          project IDs &amp; QR posters
                        </li>
                        <li>
                          <span className="checkCircle">✓</span> Clear technical
                          documentation
                        </li>
                        <li>
                          <span className="checkCircle">✓</span> Verifiable
                          student &amp; faculty credit
                        </li>
                      </ul>
                    </div>
                    <div className="aboutBadge3d iconCoral" aria-hidden="true">
                      🎯
                    </div>
                  </div>
                </TiltCard>

                <TiltCard>
                  <div className="aboutCard">
                    <div>
                      <div className="aboutLabel">Who we are</div>
                      <h3>Student &amp; faculty teams</h3>
                      <ul className="pillarList">
                        <li>
                          <span className="checkCircle">✓</span> {rows.length}{" "}
                          published innovations
                        </li>
                        <li>
                          <span className="checkCircle">✓</span>{" "}
                          {categories.length || 1} active research tracks
                        </li>
                        <li>
                          <span className="checkCircle">✓</span> Peer-reviewed
                          editorial workflow
                        </li>
                      </ul>
                    </div>
                    <div className="aboutBadge3d iconViolet" aria-hidden="true">
                      ✦
                    </div>
                  </div>
                </TiltCard>
              </div>
            </section>

            {/* 6. 8-Item Minimal Features Grid */}
            <section className="sectionBlock">
              <div className="centerHead">
                <span className="eyebrow">Features</span>
                <h2>Built for permanent academic records.</h2>
              </div>
              <div className="featuresGrid">
                <div className="featureItem">
                  <div className="featureIcon">⚡</div>
                  <h3>Fast Edge Delivery</h3>
                  <p>Served globally from Cloudflare Workers and D1.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">🛡️</div>
                  <h3>Peer Review</h3>
                  <p>Faculty approval before any draft goes public.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">🔗</div>
                  <h3>QR Poster Links</h3>
                  <p>Physical wall posters resolve straight to live docs.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">🗂️</div>
                  <h3>Revision History</h3>
                  <p>Every approved edit preserves prior versions.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">📊</div>
                  <h3>Daily Analytics</h3>
                  <p>Tracks page views and QR scans cleanly.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">🖼️</div>
                  <h3>Media Galleries</h3>
                  <p>Prototype photos stored and served securely.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">🧭</div>
                  <h3>Project Timelines</h3>
                  <p>Chronological milestones from idea to release.</p>
                </div>
                <div className="featureItem">
                  <div className="featureIcon">🎓</div>
                  <h3>Team Attribution</h3>
                  <p>Dedicated directories for teams and awards.</p>
                </div>
              </div>
            </section>

            {/* 7. Interactive Innovation Catalogue */}
            <section id="collection" className="sectionBlock">
              <div className="centerHead">
                <span className="eyebrow">Showcase</span>
                <h2>Innovation catalogue</h2>
                <p role="status">
                  {state ||
                    (results.length
                      ? results.length + " innovations"
                      : rows.length
                        ? "No matching innovations."
                        : "The department has yet to publish its first innovation.")}
                </p>
              </div>

              <div className="controls">
                <input
                  aria-label="Search innovations"
                  placeholder="Search projects, technologies or year"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
                <select
                  aria-label="Category"
                  value={category}
                  onChange={(e) => filter(e.target.value)}
                >
                  <option value="">All categories</option>
                  {categories.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>

              {!!categories.length && (
                <div
                  className="chipRow"
                  role="group"
                  aria-label="Quick category filter"
                >
                  <button
                    type="button"
                    className={`chip ${category === "" ? "active" : ""}`}
                    onClick={() => filter("")}
                  >
                    All
                  </button>
                  {categories.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`chip ${category === c ? "active" : ""}`}
                      onClick={() => filter(c === category ? "" : c)}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              )}

              <div className="grid">
                {results.map((p) => (
                  <TiltCard key={p.id}>
                    <article className="card">
                      <div>
                        <div className="cardTop">
                          <span className="tag">{p.category}</span>
                          <span className="yearTag">{p.year}</span>
                        </div>
                        <h3>
                          <a href={"/p/" + p.id}>{p.title} ↗</a>
                        </h3>
                        <p>{p.summary}</p>
                      </div>
                      <div className="cardFoot">
                        <span>{p.status}</span>
                        <span>·</span>
                        <span>{p.technology}</span>
                      </div>
                    </article>
                  </TiltCard>
                ))}
              </div>
            </section>

            {/* 8. FAQ Section */}
            <section className="sectionBlock">
              <div className="centerHead">
                <span className="eyebrow">FAQ</span>
                <h2>Frequently Asked Questions</h2>
              </div>
              <div className="faqGrid">
                <div className="faqItem">
                  <h3>What projects appear here?</h3>
                  <p>
                    Approved student and faculty engineering projects from the
                    Department of Computer Science &amp; Engineering.
                  </p>
                </div>
                <div className="faqItem">
                  <h3>How do wall QR codes work?</h3>
                  <p>
                    Each Innovation Wall poster encodes a permanent{" "}
                    <code>/p/IN-...</code> link that opens the live project
                    record.
                  </p>
                </div>
                <div className="faqItem">
                  <h3>How are edits reviewed?</h3>
                  <p>
                    Student drafts are reviewed and approved by assigned faculty
                    before any update is published.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}
      </main>

      <footer className="shell">
        <div className="footerGrid">
          <div>
            <a className="brand" href="/">
              <span className="brandMark" aria-hidden="true">
                ◈
              </span>
              <span>Innovation Nexus</span>
            </a>
            <p style={{ maxWidth: 340, fontSize: 14, marginTop: 12 }}>
              Connecting projects on the departmental Innovation Wall with
              permanent digital records.
            </p>
          </div>
          <div className="footerCol">
            <h4>Pages</h4>
            <a href="/#collection">Innovations</a>
            <a href="/teams">Teams</a>
            <a href="/achievements">Achievements</a>
            <a href="/#department">Department</a>
          </div>
          <div className="footerCol">
            <h4>Institution</h4>
            <a href="/#collection">CSE / CSE (AI)</a>
            <a href="/teams">Project Teams</a>
            <a href="/achievements">Honors &amp; Awards</a>
          </div>
        </div>
        <div className="footerBottom">
          <span>
            Adina Institute of Science and Technology · Developed by Akshansh
            Tamrakar
          </span>
          <span>
            Project views and QR referrals are counted in daily totals.
          </span>
        </div>
      </footer>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Exhibition />);
