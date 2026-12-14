# AutoAttend - Intelligent Attendance Console

AutoAttend is a showcase-ready browser prototype based on the supplied FRAS project report. It demonstrates the complete supervised attendance workflow without claiming to run a production biometric model.

## Features

- Role-aware operator dashboard
- Student enrolment and activation controls
- Session creation and closure
- Optional webcam preview with a live face-detection status (uses the browser's built-in `FaceDetector` where available)
- Present / pending / absent status for every enrolled student, per session run
- Optional webcam preview with simulated recognition outcomes
- Duplicate attendance prevention
- Low-confidence review queue
- Attendance correction with mandatory audit reason
- Reports, filters, CSV export and print view
- Privacy, retention and model-version transparency
- Responsive, accessible interface
- Browser-local persistence for a reliable demo

## Run locally

Open `dist/index.html` in a modern browser. For webcam access, serve the folder from localhost, for example:

```powershell
npx serve dist
```

Camera access is optional. The recognition controls remain usable as a safe simulation.

## Demo walkthrough

1. Open **Live session** and start a session.
2. Enable the camera if desired.
3. Watch the **Face detection** badge. With the camera on and a supported browser (Chromium-based), recognition waits until exactly one face is in frame. Without a camera or detector, the simulation runs as before.
4. Use **Recognize next** to cycle through confirmed, uncertain, unknown and duplicate outcomes. Students appear as present once recognised; everyone else stays absent until the session closes.
5. Open **Review queue** to approve or reject uncertain observations.
6. Open **Reports**, choose a session, and filter by present, absent or pending. Export or print the result.
7. Open **Audit log** to show traceable administrative actions.

## Attendance logic

- A student is **present** for a session run once a confirmed or reviewed record exists for that run.
- A student is **pending** while an uncertain observation for that run awaits review.
- A student is **absent** when they are active, enrolled, and neither present nor pending.
- Each run is kept separately, so a student recognised in one class is still absent from another.
- Absence is derived from the roster, not stored, so enrolling or deactivating a student updates past reports.
- The browser stores data under `autoattend-state-v2`. Earlier v1 demo data is not migrated; use **Reset demo data** if needed.

## Important note

This is a functional demonstration of the attendance workflow. Recognition events are simulated and clearly labelled. A real deployment must integrate and validate an approved face-recognition and liveness service, obtain consent, calibrate thresholds, and apply institutional privacy and retention policy.
