/**
 * Copyright (c) 2026 FJ. All Rights Reserved.
 * JimYass 06 — Homepage Entry Module
 * Provides a click-initiated "khan khan khan" engine rev, futuristic sweep
 * animation, mute toggle, and reduced-motion control for index.html.
 */

import { KhanEngineAudio } from "./jim-yass-06-audio.js";

const MOTION_STORAGE_KEY = "fj-jimyass-reduced-motion";

export function initJimYassHomeEntry(container) {
  if (!container) return null;
  const audio = new KhanEngineAudio();
  let reducedMotion = (() => {
    try {
      const stored = localStorage.getItem(MOTION_STORAGE_KEY);
      if (stored !== null) return stored === "1";
    } catch (_) {
      // Ignore
    }
    return window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
  })();

  const card = document.createElement("section");
  card.className = `jy-entry-card${reducedMotion ? " jy-entry-reduced" : ""}`;
  card.setAttribute("aria-label", "JimYass 06 Hyper-Garage entry");

  const sweep = document.createElement("div");
  sweep.className = "jy-entry-sweep";
  sweep.setAttribute("aria-hidden", "true");

  const head = document.createElement("div");
  head.className = "jy-entry-head";
  const left = document.createElement("div");
  const eyebrow = document.createElement("p");
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "FJ / 006 / HYPER-GARAGE";
  const title = document.createElement("h2");
  title.className = "jy-entry-title";
  title.textContent = "JimYass 06 Marketplace";
  left.append(eyebrow, title);

  const status = document.createElement("p");
  status.className = "jy-entry-status";
  status.setAttribute("role", "status");
  status.setAttribute("aria-live", "polite");
  status.textContent = "IDLE · 900 RPM";
  head.append(left, status);

  const actions = document.createElement("div");
  actions.className = "jy-entry-actions";

  const revBtn = document.createElement("button");
  revBtn.type = "button";
  revBtn.className = "jy-entry-btn jy-entry-primary";
  revBtn.textContent = "Rev Engine (Khan ×3) ⚡";

  const enterLink = document.createElement("a");
  enterLink.className = "jy-entry-btn";
  enterLink.href = "/jim-yass-06/";
  enterLink.textContent = "Enter Showroom ↗";

  const muteBtn = document.createElement("button");
  muteBtn.type = "button";
  muteBtn.className = "jy-entry-btn";

  const motionBtn = document.createElement("button");
  motionBtn.type = "button";
  motionBtn.className = "jy-entry-btn";

  const syncLabels = () => {
    const muted = audio.isMuted();
    muteBtn.setAttribute("aria-pressed", String(muted));
    muteBtn.textContent = muted ? "Muted" : "Sound On";
    motionBtn.setAttribute("aria-pressed", String(reducedMotion));
    motionBtn.textContent = reducedMotion ? "Reduced Motion" : "Full Motion";
    card.classList.toggle("jy-entry-reduced", reducedMotion);
  };

  revBtn.addEventListener("click", () => {
    if (!reducedMotion) card.classList.add("is-revving");
    audio.playKhanSequence({
      onPulse(pulse) {
        status.textContent = `${pulse.label} · ${pulse.rpm.toLocaleString()} RPM`;
      },
      onFinish() {
        card.classList.remove("is-revving");
        status.textContent = "IDLE · 900 RPM";
      }
    });
  });

  muteBtn.addEventListener("click", () => {
    audio.setMuted(!audio.isMuted());
    syncLabels();
  });

  motionBtn.addEventListener("click", () => {
    reducedMotion = !reducedMotion;
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, reducedMotion ? "1" : "0");
    } catch (_) {
      // Ignore
    }
    if (reducedMotion) card.classList.remove("is-revving");
    syncLabels();
  });

  syncLabels();
  actions.append(revBtn, enterLink, muteBtn, motionBtn);
  card.append(sweep, head, actions);
  container.replaceChildren(card);
  return { audio, card };
}

const defaultContainer = typeof document !== "undefined" ? document.querySelector("#jy-home-entry") : null;
if (defaultContainer) {
  initJimYassHomeEntry(defaultContainer);
}
