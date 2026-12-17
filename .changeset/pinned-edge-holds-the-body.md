---
'@code-sherpas/pharos-react': patch
---

Dialog, AlertDialog, Sheet and SidePanel: a layer that opens, or moves the focus, to a control in its
pinned header or footer keeps its content where it was in Safari too. WebKit scrolls the content
to where a sticky edge lies in the flow, and it could do so a frame after the layer had put it
back, so a Dialog that opened with the focus on its footer's button sometimes showed the end of its
text instead of its start. For a few frames after such a focus, and until the opening motion ends,
a scroll the browser makes on its own is undone. The person's scroll (a wheel, a touch, a key or a
press) and a script's (through the panel's `scrollTop`, `scrollTo`, `scroll` or `scrollBy`) end
that and are left where they land, as before. No API change.
