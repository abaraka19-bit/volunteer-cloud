# Proposed architecture — not yet deployed
```mermaid
flowchart TD
  V[Public visitor / authorised volunteer / coordinator] -->|HTTPS| A[Render Web Service: Node.js REST API + Arabic UI]
  A -->|Server-side Firestore SDK over HTTPS| D[(Google Cloud Firestore)]
  G[GitHub source] -->|Reviewed deployment| A
  S[GitHub Actions daily schedule] -->|Protected HTTPS export| A
  S --> B[Encrypted backup artifact]
  A --> M[Render usage / logs]
  D --> U[Firestore Usage metrics]
```
Provider roles: Render (managed compute), Google Cloud (managed NoSQL database), GitHub (source control and backup scheduler), student team (owner), coordinators/volunteers (consumers). Instructor approval is needed for Render compute. Server-only role keys and service credential. The public UI does not directly access the database. Firestore collections needs, volunteers, metadata. Seeded 50 synthetic need documents atomically.
