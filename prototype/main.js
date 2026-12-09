'use strict';
/* ポコタウン物語 試作 — 起動（すべてのファイルを読んだあとに動く） */

/* ---------- 起動 ---------- */
if (loadBroken) showLoadBroken();
resizeCanvas();
placeResidentsIdle();
render();
requestAnimationFrame(frame);
