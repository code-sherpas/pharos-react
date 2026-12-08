---
'@code-sherpas/pharos-react': patch
---

Dialog, AlertDialog, Sheet and SidePanel (both forms): in a low window, while the header and the footer stay pinned and only the content between them scrolls, a control that takes the focus now lands in the same place in every browser, wholly between them and `--pharos-spacing-2` (8px) away from them: its focus ring (4px) and 4px of air, so the ring no longer touches the line of the footer or the header. A control that fits between them but not with all that room gets what room there is; one taller than the content area shows its top. A control in the pinned header or footer, always in view, no longer moves the content.

Before, where it landed depended on the browser and on timing: Chromium and Firefox scrolled the control to the end of the content (about 16px above the footer), Safari left it 4px above the footer with its ring touching the footer's line or, when the panel had not finished measuring itself as it took the focus, revealed it against a header and footer smaller than they ended up; and Safari scrolled the content when the focus went to a button in the pinned footer. Now the panel places the control itself in the next frame, after the browser's own scroll and before the paint, from where the content was before the focus moved; and again when the header or the footer change size while the control is in sight. A script that focuses a control inside such a panel and wants the content elsewhere sets that scroll after the next frame: a scroll it makes in the same frame as the focus is replaced.

Deliberate visual change, no API change.
