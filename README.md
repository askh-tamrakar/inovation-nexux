# Innovation Nexus

### Where Ideas Evolve into Reality.

The exhibition includes published team and achievement directories, reviewed project imagery and permanent archival pages. Faculty custodians can manage access, inspect daily traffic and operate encrypted backups. See [Exhibition operations](docs/OPERATIONS.md).

Developed by Akshansh Tamrakar, B.Tech — Computer Science & Engineering (AI), for the Department of Computer Science & Engineering at Adina Institute of Science and Technology. The platform connects the physical Innovation Wall to permanent digital project records that future students and faculty can maintain.

The public catalogue supports search, category filtering and project detail pages. The editorial workspace supports drafts, assigned projects, review, approval and publication. Local fixtures are explicitly labeled. The production catalogue starts empty.

```mermaid
flowchart LR
 Visitor --> PublicWorker --> PublishedD1
 Editor --> Access --> AdminWorker --> PrivateD1
 AdminWorker -->|Approved snapshots| PublishedD1
```

Each Worker serves its own compiled React application. Public bindings contain only published records. The private database retains the current working copy and revision history. An approved revision is copied to public storage using a monotonic version check. A retry after interruption can finish the private state transition.

See [setup](SETUP.md) for commands, [handover](HANDOVER.md) for ownership and [implementation status](IMPLEMENTATION.md) for outstanding work. Licensing is pending institutional review.
