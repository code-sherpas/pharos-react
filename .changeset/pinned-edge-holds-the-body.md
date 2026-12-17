---
'@code-sherpas/pharos-react': patch
---

Dialog, AlertDialog, Sheet and SidePanel: a layer that opens, or moves the focus, to a control in its
pinned header or footer keeps its content where it was in Safari too. WebKit scrolls the content
to where a sticky edge lies in the flow — the end of the content for the footer — and it could do
so a frame after the layer had put it back, so a Dialog that opened with the focus on its footer's
button sometimes showed the end of its text instead of its start. For a few frames after such a
focus, and until the opening motion ends, a scroll that takes the content to that end is undone
unless the person made it (a wheel, a touch, a key or a press). A script's scroll anywhere else,
once the frame after the focus has passed, is left as before. No API change.
