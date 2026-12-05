---
'@code-sherpas/pharos-react': patch
---

`Dialog`: a dialog closed while the window crosses `breakpoint.compact` — a phone turned, a window narrowed during the closing motion — now finishes closing. Before, changing between centered and full screen turned the panel's transitions off for an instant, which cancelled the closing motion; Base UI waits for that motion to end before unmounting, so the dialog stayed mounted with its transparent backdrop over the page, taking every click until a reload. The form now changes without motion only while the dialog is open; a closing dialog finishes its closing motion in the new form. `AlertDialog`, `Sheet` and `SidePanel` did not have this problem.
