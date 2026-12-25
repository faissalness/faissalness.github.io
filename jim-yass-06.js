import { confirmInPage } from "./fj-dialog.mjs";
/**
 * Copyright (c) 2026 FJ. All Rights Reserved.
 * JimYass 06 — Futuristic Car Enthusiast Telemetry & Marketplace Frontend
 */

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { connectAuthEmulator, getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { connectFirestoreEmulator, doc, getDoc, getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { firebaseConfig, ownerUid, frequencyApiOrigin } from "./firebase-config.js";
import { KhanEngineAudio } from "./jim-yass-06-audio.js";

const API = frequencyApiOrigin();
const $ = selector => document.querySelector(selector);

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
if (location.hostname === "127.0.0.1") {
  connectAuthEmulator(auth, "http://127.0.0.1:9099", { disableWarnings: true });
  connectFirestoreEmulator(db, "127.0.0.1", 8080);
}

const engineAudio = new KhanEngineAudio();
const MOTION_STORAGE_KEY = "fj-jimyass-reduced-motion";

let activeUser = null;
let isOwner = false;
let currentListings = [];
let activeDetailListing = null;
let activeGalleryIndex = 0;
let lastFocusedElement = null;
let searchDebounceTimer = null;
let reducedMotion = false;
let windAnimFrame = null;
let windSpeedFactor = 1;
const activeObjectUrls = new Set();

function revokeTrackedUrls() {
  for (const url of activeObjectUrls) {
    URL.revokeObjectURL(url);
  }
  activeObjectUrls.clear();
}

function setStatus(element, message, state = "info") {
  if (!element) return;
  if (!message) {
    element.hidden = true;
    element.textContent = "";
    return;
  }
  element.textContent = message;
  element.dataset.state = state;
  element.hidden = false;
}

function setGlobalStatus(message, state = "info") {
  setStatus($("#jy-global-status"), message, state);
}

function formatPrice(amount, currency = "USD") {
  try {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0
    }).format(amount);
  } catch (_) {
    return `${currency} ${Number(amount || 0).toLocaleString()}`;
  }
}

async function apiRequest(path, options = {}) {
  if (!activeUser) throw new Error("Sign in required");
  const token = await activeUser.getIdToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    ...(options.headers || {})
  };
  if (!(options.body instanceof Blob) && !(options.body instanceof File) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  const response = await fetch(`${API}${path}`, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  return data;
}

async function loadProtectedPhotoIntoImg(photoId, imgElement, fallbackElement = null) {
  if (!activeUser || !photoId || !imgElement) return;
  try {
    const token = await activeUser.getIdToken();
    const res = await fetch(`${API}/api/jimyass/photos/${encodeURIComponent(photoId)}`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    if (!res.ok) throw new Error("Photo unavailable");
    const blob = await res.blob();
    if (!imgElement.isConnected) return;
    const url = URL.createObjectURL(blob);
    activeObjectUrls.add(url);
    imgElement.src = url;
    imgElement.hidden = false;
    if (fallbackElement) fallbackElement.hidden = true;
  } catch (_) {
    imgElement.hidden = true;
    if (fallbackElement) fallbackElement.hidden = false;
  }
}

// ---- Motion & Wind-Tunnel Canvas Telemetry ----

function initReducedMotionState() {
  const osReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches || false;
  let stored = null;
  try {
    stored = localStorage.getItem(MOTION_STORAGE_KEY);
  } catch (_) {
    stored = null;
  }
  reducedMotion = stored !== null ? stored === "1" : osReduced;
  applyReducedMotionUi();
}

function applyReducedMotionUi() {
  document.body.classList.toggle("jy-reduced-motion", reducedMotion);
  const btn = $("#jy-motion-btn");
  if (btn) {
    btn.setAttribute("aria-pressed", String(reducedMotion));
    btn.textContent = reducedMotion ? "⏸ Reduced Motion" : "✦ Full Motion";
  }
  if (reducedMotion && windAnimFrame) {
    cancelAnimationFrame(windAnimFrame);
    windAnimFrame = null;
    drawStaticWindFrame();
  } else if (!reducedMotion && !windAnimFrame && !$("#jy-app")?.hidden) {
    startWindCanvas();
  }
}

function drawStaticWindFrame() {
  const canvas = $("#jy-wind-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = "rgba(203, 255, 89, 0.14)";
  ctx.lineWidth = 1;
  for (let i = 0; i < 6; i++) {
    const y = 52 + i * 48;
    ctx.beginPath();
    ctx.moveTo(20, y);
    ctx.lineTo(canvas.width - 20, y);
    ctx.stroke();
  }
}

function startWindCanvas() {
  const canvas = $("#jy-wind-canvas");
  if (!canvas || reducedMotion) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const streaks = Array.from({ length: 28 }, (_, i) => ({
    x: (i * 47) % canvas.width,
    y: 28 + ((i * 31) % (canvas.height - 56)),
    len: 36 + (i % 5) * 26,
    speed: 2.2 + (i % 4) * 1.1,
    lime: i % 3 === 0
  }));

  const tick = () => {
    if (reducedMotion || $("#jy-app")?.hidden) {
      windAnimFrame = null;
      return;
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const s of streaks) {
      s.x += s.speed * windSpeedFactor;
      if (s.x > canvas.width + s.len) {
        s.x = -s.len;
      }
      const grad = ctx.createLinearGradient(s.x - s.len, s.y, s.x, s.y);
      grad.addColorStop(0, "rgba(203,255,89,0)");
      grad.addColorStop(1, s.lime ? "rgba(203,255,89,0.42)" : "rgba(134,217,255,0.28)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.lime ? 1.6 : 1;
      ctx.beginPath();
      ctx.moveTo(s.x - s.len, s.y);
      ctx.lineTo(s.x, s.y);
      ctx.stroke();
    }
    windAnimFrame = requestAnimationFrame(tick);
  };
  windAnimFrame = requestAnimationFrame(tick);
}

function updateMuteUi() {
  const muted = engineAudio.isMuted();
  const btn = $("#jy-mute-btn");
  if (btn) {
    btn.setAttribute("aria-pressed", String(muted));
    btn.textContent = muted ? "🔇 Muted" : "🔊 Sound On";
  }
}

function updateTelemetryGauges(rpm, boost, statusText) {
  const rpmEl = $("#jy-rpm-value");
  const rpmBar = $("#jy-rpm-bar");
  const boostEl = $("#jy-boost-value");
  const boostBar = $("#jy-boost-bar");
  const statusEl = $("#jy-rev-status");
  if (rpmEl) rpmEl.textContent = String(rpm).padStart(4, "0");
  if (rpmBar) rpmBar.style.width = `${Math.min(100, Math.max(8, Math.round((rpm / 9000) * 100)))}%`;
  if (boostEl) boostEl.textContent = `${(boost * 1.8).toFixed(1)} BAR`;
  if (boostBar) boostBar.style.width = `${Math.min(100, Math.max(4, Math.round(boost * 100)))}%`;
  if (statusEl && statusText) statusEl.textContent = statusText;
}

function triggerKhanRev() {
  const stage = $("#jy-stage");
  if (stage) stage.classList.add("is-revving");
  windSpeedFactor = reducedMotion ? 1 : 4.2;

  engineAudio.playKhanSequence({
    onPulse(pulse) {
      updateTelemetryGauges(
        pulse.rpm,
        pulse.boost,
        `${pulse.label} · ${pulse.rpm.toLocaleString()} RPM · PULSE ${pulse.index}/3${engineAudio.isMuted() ? " (MUTED)" : ""}`
      );
      if (stage && !reducedMotion) {
        stage.classList.remove("pulse-active");
        void stage.offsetWidth;
        stage.classList.add("pulse-active");
      }
    },
    onFinish() {
      if (stage) {
        stage.classList.remove("is-revving", "pulse-active");
      }
      windSpeedFactor = 1;
      updateTelemetryGauges(900, 0, "IDLE · 900 RPM · STANDBY");
    }
  });
}

// ---- Marketplace Listings & Filtering ----

function populateFilterOptions(facets) {
  const updateSelect = (selectEl, items, allLabel) => {
    if (!selectEl) return;
    const prev = selectEl.value;
    selectEl.replaceChildren();
    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = allLabel;
    selectEl.append(defaultOpt);
    for (const val of items || []) {
      const opt = document.createElement("option");
      opt.value = val;
      opt.textContent = val;
      selectEl.append(opt);
    }
    if ([...selectEl.options].some(o => o.value === prev)) {
      selectEl.value = prev;
    }
  };
  updateSelect($("#jy-filter-make"), facets?.makes, "All makes");
  updateSelect($("#jy-filter-fuel"), facets?.fuels, "All powertrains");
  updateSelect($("#jy-filter-drivetrain"), facets?.drivetrains, "All drivetrains");
}

function buildQueryParams() {
  const params = new URLSearchParams();
  const q = $("#jy-search")?.value.trim();
  const make = $("#jy-filter-make")?.value;
  const fuel = $("#jy-filter-fuel")?.value;
  const drivetrain = $("#jy-filter-drivetrain")?.value;
  const maxPrice = $("#jy-filter-max-price")?.value.trim();
  const minYear = $("#jy-filter-min-year")?.value.trim();
  const sort = $("#jy-sort")?.value;
  const status = $("#jy-filter-status")?.value;

  if (q) params.set("q", q);
  if (make) params.set("make", make);
  if (fuel) params.set("fuel", fuel);
  if (drivetrain) params.set("drivetrain", drivetrain);
  if (maxPrice) params.set("maxPrice", maxPrice);
  if (minYear) params.set("minYear", minYear);
  if (sort) params.set("sort", sort);
  if (isOwner && status) params.set("status", status);
  return params.toString();
}

function renderListings(listings) {
  revokeTrackedUrls();
  const grid = $("#jy-listings-grid");
  const empty = $("#jy-empty");
  const countEl = $("#jy-result-count");
  if (!grid) return;

  grid.replaceChildren();
  if (countEl) {
    countEl.textContent = `${listings.length} ${listings.length === 1 ? "vehicle" : "vehicles"}`;
  }

  if (!listings.length) {
    if (empty) empty.hidden = false;
    return;
  }
  if (empty) empty.hidden = true;

  for (const item of listings) {
    const card = document.createElement("article");
    card.className = "jy-card";
    card.dataset.listingId = item.id;

    // Media area
    const media = document.createElement("div");
    media.className = "jy-card-media";
    const placeholder = document.createElement("div");
    placeholder.className = "jy-card-placeholder";
    placeholder.textContent = `${item.year} ${item.make} ${item.model}`;
    media.append(placeholder);

    if (item.photos?.length) {
      const img = document.createElement("img");
      img.alt = item.photos[0].caption || `${item.year} ${item.make} ${item.model}`;
      img.hidden = true;
      media.append(img);
      loadProtectedPhotoIntoImg(item.photos[0].id, img, placeholder);
    }

    const badges = document.createElement("div");
    badges.className = "jy-card-badges";
    const leftBadge = document.createElement("span");
    leftBadge.className = `jy-badge ${item.status === "published" ? "jy-badge-lime" : "jy-badge-draft"}`;
    leftBadge.textContent = item.status === "published" && item.featured ? "FEATURED" : item.status.toUpperCase();
    const rightBadge = document.createElement("span");
    rightBadge.className = "jy-badge";
    rightBadge.textContent = `${item.photos?.length || 0} ${item.photos?.length === 1 ? "PHOTO" : "PHOTOS"}`;
    badges.append(leftBadge, rightBadge);
    media.append(badges);

    // Body area
    const body = document.createElement("div");
    body.className = "jy-card-body";

    const kicker = document.createElement("span");
    kicker.className = "jy-card-kicker";
    kicker.textContent = `${item.year} · ${item.make} ${item.model}${item.location ? ` · ${item.location}` : ""}`;

    const title = document.createElement("h3");
    title.className = "jy-card-title";
    title.textContent = item.title;

    const price = document.createElement("div");
    price.className = "jy-card-price";
    price.textContent = formatPrice(item.price, item.currency);

    const pills = document.createElement("div");
    pills.className = "jy-card-pills";
    const pillValues = [
      `${Number(item.mileage || 0).toLocaleString()} km`,
      item.horsepower ? `${item.horsepower} HP` : null,
      item.drivetrain || null,
      item.fuelType || null
    ].filter(Boolean);
    for (const val of pillValues) {
      const pill = document.createElement("span");
      pill.className = "jy-pill";
      pill.textContent = val;
      pills.append(pill);
    }

    const desc = document.createElement("p");
    desc.className = "jy-card-desc";
    desc.textContent = item.description;

    const actions = document.createElement("div");
    actions.className = "jy-card-actions";

    const inspectBtn = document.createElement("button");
    inspectBtn.type = "button";
    inspectBtn.className = "primary-button compact-btn";
    inspectBtn.textContent = "Inspect & Inquire";
    inspectBtn.addEventListener("click", () => openListingDetail(item.id, inspectBtn));
    actions.append(inspectBtn);

    if (isOwner) {
      const ownerBtns = document.createElement("div");
      ownerBtns.className = "jy-card-owner-btns";

      const editBtn = document.createElement("button");
      editBtn.type = "button";
      editBtn.className = "text-button";
      editBtn.textContent = "Edit";
      editBtn.addEventListener("click", () => openEditorForListing(item));

      const pubBtn = document.createElement("button");
      pubBtn.type = "button";
      pubBtn.className = "text-button";
      pubBtn.textContent = item.status === "published" ? "Unpublish" : "Publish";
      pubBtn.addEventListener("click", async () => {
        pubBtn.disabled = true;
        const targetStatus = item.status === "published" ? "draft" : "published";
        try {
          await apiRequest(`/api/jimyass/listings/${encodeURIComponent(item.id)}/publish`, {
            method: "POST",
            body: JSON.stringify({ status: targetStatus })
          });
          setGlobalStatus(`Listing "${item.title}" updated to ${targetStatus}.`, "success");
          await loadListings();
        } catch (err) {
          setGlobalStatus(err.message, "error");
          pubBtn.disabled = false;
        }
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "text-button jy-danger-link";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", async () => {
        const actor=activeUser?.uid;
        if (!actor || !await confirmInPage(`Permanently delete "${item.title}" and all its photos and comments?`,{acceptLabel:"Delete listing",destructive:true}) || activeUser?.uid!==actor || !delBtn.isConnected || !isOwner) return;
        delBtn.disabled = true;
        try {
          await apiRequest(`/api/jimyass/listings/${encodeURIComponent(item.id)}`, { method: "DELETE" });
          setGlobalStatus(`Deleted "${item.title}".`, "success");
          await loadListings();
        } catch (err) {
          setGlobalStatus(err.message, "error");
          delBtn.disabled = false;
        }
      });

      ownerBtns.append(editBtn, pubBtn, delBtn);
      actions.append(ownerBtns);
    }

    body.append(kicker, title, price, pills, desc, actions);
    card.append(media, body);
    grid.append(card);
  }
}

async function loadListings() {
  const loading = $("#jy-loading");
  if (loading) loading.hidden = false;
  try {
    const qs = buildQueryParams();
    const data = await apiRequest(`/api/jimyass/listings${qs ? `?${qs}` : ""}`);
    currentListings = data.listings || [];
    populateFilterOptions(data.facets);
    renderListings(currentListings);
  } catch (err) {
    setGlobalStatus(`Could not load listings: ${err.message}`, "error");
    renderListings([]);
  } finally {
    if (loading) loading.hidden = true;
  }
}

// ---- Listing Detail Modal, Gallery, Inquiry & Comments ----

function updateGalleryView() {
  const photos = activeDetailListing?.photos || [];
  const mainImg = $("#jy-gallery-main-img");
  const placeholder = $("#jy-gallery-placeholder");
  const prevBtn = $("#jy-gallery-prev");
  const nextBtn = $("#jy-gallery-next");
  const captionEl = $("#jy-gallery-caption");
  const counterEl = $("#jy-gallery-counter");
  const thumbs = $("#jy-gallery-thumbs");

  thumbs.replaceChildren();
  if (!photos.length) {
    mainImg.hidden = true;
    placeholder.hidden = false;
    prevBtn.hidden = true;
    nextBtn.hidden = true;
    captionEl.textContent = "No photographs uploaded yet";
    counterEl.textContent = "0 / 0";
    return;
  }

  activeGalleryIndex = ((activeGalleryIndex % photos.length) + photos.length) % photos.length;
  const activePhoto = photos[activeGalleryIndex];
  mainImg.alt = activePhoto.caption || `${activeDetailListing.title} photo ${activeGalleryIndex + 1}`;
  loadProtectedPhotoIntoImg(activePhoto.id, mainImg, placeholder);

  prevBtn.hidden = photos.length <= 1;
  nextBtn.hidden = photos.length <= 1;
  captionEl.textContent = activePhoto.caption || activeDetailListing.title;
  counterEl.textContent = `${activeGalleryIndex + 1} / ${photos.length}`;

  photos.forEach((photo, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = `jy-thumb-btn${idx === activeGalleryIndex ? " active" : ""}`;
    btn.setAttribute("aria-label", `View photo ${idx + 1}${photo.caption ? `: ${photo.caption}` : ""}`);
    const thumbImg = document.createElement("img");
    thumbImg.alt = "";
    thumbImg.hidden = true;
    btn.append(thumbImg);
    loadProtectedPhotoIntoImg(photo.id, thumbImg);
    btn.addEventListener("click", () => {
      activeGalleryIndex = idx;
      updateGalleryView();
    });
    thumbs.append(btn);
  });
}

function renderDetailSpecs(listing) {
  const dl = $("#jy-detail-specs");
  dl.replaceChildren();
  const baseSpecs = [
    { label: "Make", value: listing.make },
    { label: "Model", value: listing.model },
    { label: "Year", value: String(listing.year) },
    { label: "Mileage", value: `${Number(listing.mileage || 0).toLocaleString()} km` },
    listing.horsepower ? { label: "Power", value: `${listing.horsepower} HP` } : null,
    listing.drivetrain ? { label: "Drivetrain", value: listing.drivetrain } : null,
    listing.fuelType ? { label: "Powertrain", value: listing.fuelType } : null,
    listing.transmission ? { label: "Transmission", value: listing.transmission } : null,
    listing.exteriorColor ? { label: "Exterior", value: listing.exteriorColor } : null,
    listing.location ? { label: "Location", value: listing.location } : null,
    ...(listing.specs || [])
  ].filter(Boolean);

  for (const spec of baseSpecs) {
    const box = document.createElement("div");
    box.className = "jy-spec-item";
    const dt = document.createElement("dt");
    dt.textContent = spec.label;
    const dd = document.createElement("dd");
    dd.textContent = spec.value;
    box.append(dt, dd);
    dl.append(box);
  }
}

function renderComments(comments) {
  const list = $("#jy-comments-list");
  list.replaceChildren();
  if (!comments.length) {
    const empty = document.createElement("p");
    empty.className = "micro-note";
    empty.textContent = "No comments yet. Start the discussion.";
    list.append(empty);
    return;
  }
  for (const comment of comments) {
    const card = document.createElement("article");
    card.className = "jy-comment-card";
    const head = document.createElement("div");
    head.className = "jy-comment-head";
    const author = document.createElement("span");
    author.className = "jy-comment-author";
    author.textContent = comment.authorName || "FJ Member";
    const right = document.createElement("div");
    right.style.display = "flex";
    right.style.gap = "10px";
    right.style.alignItems = "center";
    const date = document.createElement("span");
    date.className = "jy-comment-date";
    date.textContent = new Date(comment.createdAt).toLocaleString();
    right.append(date);
    if (comment.canDelete) {
      const del = document.createElement("button");
      del.type = "button";
      del.className = "text-button jy-danger-link";
      del.textContent = "Delete";
      del.addEventListener("click", async () => {
        del.disabled = true;
        try {
          await apiRequest(
            `/api/jimyass/listings/${encodeURIComponent(activeDetailListing.id)}/comments/${encodeURIComponent(comment.id)}`,
            { method: "DELETE" }
          );
          await refreshActiveComments();
        } catch (err) {
          setStatus($("#jy-comment-status"), err.message, "error");
          del.disabled = false;
        }
      });
      right.append(del);
    }
    head.append(author, right);

    const body = document.createElement("p");
    body.className = "jy-comment-body";
    body.textContent = comment.body;
    card.append(head, body);
    list.append(card);
  }
}

async function refreshActiveComments() {
  if (!activeDetailListing) return;
  const res = await apiRequest(`/api/jimyass/listings/${encodeURIComponent(activeDetailListing.id)}/comments`);
  renderComments(res.comments || []);
}

async function openListingDetail(listingId, triggerEl = null) {
  lastFocusedElement = triggerEl || document.activeElement;
  setStatus($("#jy-inq-status"), "");
  setStatus($("#jy-comment-status"), "");
  try {
    const data = await apiRequest(`/api/jimyass/listings/${encodeURIComponent(listingId)}`);
    activeDetailListing = data.listing;
    activeGalleryIndex = 0;

    $("#jy-detail-eyebrow").textContent = `${activeDetailListing.year} · ${activeDetailListing.make} ${activeDetailListing.model}`;
    $("#jy-detail-title").textContent = activeDetailListing.title;
    $("#jy-detail-price").textContent = formatPrice(activeDetailListing.price, activeDetailListing.currency);
    $("#jy-detail-status-badge").textContent = activeDetailListing.status.toUpperCase();
    $("#jy-detail-description").textContent = activeDetailListing.description;

    renderDetailSpecs(activeDetailListing);
    updateGalleryView();
    renderComments(data.comments || []);

    $("#jy-detail-backdrop").hidden = false;
    $("#jy-detail-dialog").focus();
  } catch (err) {
    setGlobalStatus(`Could not open listing: ${err.message}`, "error");
  }
}

function closeListingDetail() {
  $("#jy-detail-backdrop").hidden = true;
  activeDetailListing = null;
  if (lastFocusedElement && typeof lastFocusedElement.focus === "function") {
    lastFocusedElement.focus();
  }
}

// ---- Owner Listing Studio (Create / Edit / Photos) ----

function addSpecRow(label = "", value = "") {
  const container = $("#jy-specs-rows");
  if (!container || container.children.length >= 16) return;
  const row = document.createElement("div");
  row.className = "jy-spec-row";
  const labelInput = document.createElement("input");
  labelInput.type = "text";
  labelInput.maxLength = 40;
  labelInput.placeholder = "Spec label (e.g. 0-100 km/h)";
  labelInput.value = label;

  const valInput = document.createElement("input");
  valInput.type = "text";
  valInput.maxLength = 100;
  valInput.placeholder = "Spec value (e.g. 2.2 s)";
  valInput.value = value;

  const removeBtn = document.createElement("button");
  removeBtn.type = "button";
  removeBtn.className = "jy-ctrl-btn";
  removeBtn.textContent = "Remove";
  removeBtn.addEventListener("click", () => row.remove());

  row.append(labelInput, valInput, removeBtn);
  container.append(row);
}

function renderEditorExistingPhotos(listing) {
  const grid = $("#jy-editor-existing-photos");
  grid.replaceChildren();
  if (!listing?.photos?.length) return;

  for (const photo of listing.photos) {
    const card = document.createElement("div");
    card.className = "jy-editor-photo-card";
    const img = document.createElement("img");
    img.alt = photo.caption || "Listing photograph";
    img.hidden = true;
    loadProtectedPhotoIntoImg(photo.id, img);
    const caption = document.createElement("p");
    caption.textContent = photo.caption || `Photo #${photo.sortOrder + 1}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "text-button jy-danger-link";
    remove.textContent = "Remove Photo";
    remove.addEventListener("click", async () => {
      remove.disabled = true;
      try {
        await apiRequest(`/api/jimyass/listings/${encodeURIComponent(listing.id)}/photos/${encodeURIComponent(photo.id)}`, {
          method: "DELETE"
        });
        card.remove();
        await loadListings();
      } catch (err) {
        setGlobalStatus(err.message, "error");
        remove.disabled = false;
      }
    });
    card.append(img, caption, remove);
    grid.append(card);
  }
}

function openEditorForCreate() {
  if (!isOwner) return;
  $("#jy-editor-title").textContent = "Create Vehicle Listing";
  $("#jy-listing-form").reset();
  $("#jy-edit-id").value = "";
  $("#jy-f-currency").value = "USD";
  $("#jy-f-status").value = "draft";
  $("#jy-specs-rows").replaceChildren();
  addSpecRow("0-100 km/h", "");
  addSpecRow("Top Speed", "");
  $("#jy-editor-existing-photos").replaceChildren();
  $("#jy-editor-panel").hidden = false;
  $("#jy-f-title").focus();
}

function openEditorForListing(listing) {
  if (!isOwner) return;
  $("#jy-editor-title").textContent = `Edit: ${listing.title}`;
  $("#jy-edit-id").value = listing.id;
  $("#jy-f-title").value = listing.title;
  $("#jy-f-make").value = listing.make;
  $("#jy-f-model").value = listing.model;
  $("#jy-f-year").value = listing.year;
  $("#jy-f-price").value = listing.price;
  $("#jy-f-currency").value = listing.currency || "USD";
  $("#jy-f-mileage").value = listing.mileage ?? 0;
  $("#jy-f-hp").value = listing.horsepower ?? "";
  $("#jy-f-drivetrain").value = listing.drivetrain || "";
  $("#jy-f-fuel").value = listing.fuelType || "";
  $("#jy-f-transmission").value = listing.transmission || "";
  $("#jy-f-color").value = listing.exteriorColor || "";
  $("#jy-f-location").value = listing.location || "";
  $("#jy-f-status").value = listing.status || "draft";
  $("#jy-f-featured").checked = Boolean(listing.featured);
  $("#jy-f-description").value = listing.description || "";
  $("#jy-f-photos").value = "";
  $("#jy-f-photo-caption").value = "";

  const specsBox = $("#jy-specs-rows");
  specsBox.replaceChildren();
  for (const spec of listing.specs || []) {
    addSpecRow(spec.label, spec.value);
  }
  renderEditorExistingPhotos(listing);
  $("#jy-editor-panel").hidden = false;
  $("#jy-f-title").focus();
}

async function uploadSelectedPhotos(listingId) {
  const files = Array.from($("#jy-f-photos").files || []);
  const caption = $("#jy-f-photo-caption").value.trim();
  for (const file of files) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      throw new Error(`${file.name}: choose a PNG, JPEG, or WebP image`);
    }
    if (file.size > 524288) {
      throw new Error(`${file.name} exceeds 512 KB`);
    }
    const qs = caption ? `?caption=${encodeURIComponent(caption)}` : "";
    await apiRequest(`/api/jimyass/listings/${encodeURIComponent(listingId)}/photos${qs}`, {
      method: "POST",
      headers: { "Content-Type": file.type },
      body: file
    });
  }
}

// ---- Inquiries Panels ----

async function loadOwnerInbox() {
  if (!isOwner) return;
  try {
    const data = await apiRequest("/api/jimyass/owner/inquiries");
    const inquiries = data.inquiries || [];
    const newCount = inquiries.filter(i => i.status === "new").length;
    const badge = $("#jy-owner-inbox-count");
    if (badge) badge.textContent = String(newCount);

    const list = $("#jy-owner-inbox-list");
    list.replaceChildren();
    if (!inquiries.length) {
      const empty = document.createElement("p");
      empty.className = "micro-note";
      empty.textContent = "No buyer quote or purchase inquiries yet.";
      list.append(empty);
      return;
    }

    for (const inq of inquiries) {
      const card = document.createElement("article");
      card.className = "jy-inbox-card";

      const head = document.createElement("div");
      head.className = "jy-inbox-head";
      const title = document.createElement("strong");
      title.textContent = `${inq.inquiryType.toUpperCase()} · ${inq.listingTitle || "Listing"}`;
      const meta = document.createElement("span");
      meta.className = "jy-comment-date";
      meta.textContent = `${new Date(inq.createdAt).toLocaleString()} · Email routing: ${inq.deliveryStatus}`;
      head.append(title, meta);

      const from = document.createElement("p");
      from.className = "jy-comment-author";
      from.textContent = `From: ${inq.requesterName || "FJ Member"} (${inq.requesterEmail || "verified user"}) · Reply via ${inq.preferredContact}`;

      const msg = document.createElement("p");
      msg.className = "jy-comment-body";
      msg.textContent = inq.offerPrice
        ? `Offer: ${formatPrice(inq.offerPrice, inq.currency || "USD")}\n${inq.message}`
        : inq.message;

      const controls = document.createElement("div");
      controls.className = "jy-form-actions";
      const select = document.createElement("select");
      select.setAttribute("aria-label", "Update inquiry status");
      for (const s of ["new", "reviewed", "replied", "closed"]) {
        const opt = document.createElement("option");
        opt.value = s;
        opt.textContent = s.toUpperCase();
        opt.selected = inq.status === s;
        select.append(opt);
      }
      select.addEventListener("change", async () => {
        try {
          await apiRequest(`/api/jimyass/inquiries/${encodeURIComponent(inq.id)}`, {
            method: "PATCH",
            body: JSON.stringify({ status: select.value })
          });
          await loadOwnerInbox();
        } catch (err) {
          setGlobalStatus(err.message, "error");
        }
      });
      controls.append(select);

      card.append(head, from, msg, controls);
      list.append(card);
    }
  } catch (err) {
    setGlobalStatus(`Could not load owner inquiry inbox: ${err.message}`, "error");
  }
}

async function loadMyInquiries() {
  try {
    const data = await apiRequest("/api/jimyass/my-inquiries");
    const inquiries = data.inquiries || [];
    const list = $("#jy-my-inquiries-list");
    list.replaceChildren();
    if (!inquiries.length) {
      const empty = document.createElement("p");
      empty.className = "micro-note";
      empty.textContent = "You have not submitted any quote or purchase requests yet.";
      list.append(empty);
      return;
    }
    for (const inq of inquiries) {
      const card = document.createElement("article");
      card.className = "jy-inbox-card";
      const head = document.createElement("div");
      head.className = "jy-inbox-head";
      const title = document.createElement("strong");
      title.textContent = `${inq.inquiryType.toUpperCase()} · ${inq.listingTitle || "Listing"}`;
      const statusBadge = document.createElement("span");
      statusBadge.className = "jy-badge jy-badge-lime";
      statusBadge.textContent = inq.status.toUpperCase();
      head.append(title, statusBadge);

      const msg = document.createElement("p");
      msg.className = "jy-comment-body";
      msg.textContent = inq.offerPrice
        ? `Offer: ${formatPrice(inq.offerPrice, inq.currency || "USD")} — ${inq.message}`
        : inq.message;

      const meta = document.createElement("span");
      meta.className = "jy-comment-date";
      meta.textContent = `${new Date(inq.createdAt).toLocaleString()} · Status: ${inq.deliveryStatus}`;
      card.append(head, msg, meta);
      list.append(card);
    }
  } catch (err) {
    setGlobalStatus(`Could not load your requests: ${err.message}`, "error");
  }
}

// ---- Event Listeners ----

function bindEventListeners() {
  $("#jy-rev-btn")?.addEventListener("click", triggerKhanRev);
  $("#jy-replay-btn")?.addEventListener("click", triggerKhanRev);

  $("#jy-mute-btn")?.addEventListener("click", () => {
    engineAudio.setMuted(!engineAudio.isMuted());
    updateMuteUi();
  });

  $("#jy-motion-btn")?.addEventListener("click", () => {
    reducedMotion = !reducedMotion;
    try {
      localStorage.setItem(MOTION_STORAGE_KEY, reducedMotion ? "1" : "0");
    } catch (_) {
      // Ignore
    }
    applyReducedMotionUi();
  });

  $("#jy-search")?.addEventListener("input", () => {
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => loadListings(), 220);
  });

  for (const id of ["#jy-filter-make", "#jy-filter-fuel", "#jy-filter-drivetrain", "#jy-filter-max-price", "#jy-filter-min-year", "#jy-filter-status", "#jy-sort"]) {
    $(id)?.addEventListener("change", () => loadListings());
  }

  $("#jy-reset-filters")?.addEventListener("click", () => {
    $("#jy-search").value = "";
    $("#jy-filter-make").value = "";
    $("#jy-filter-fuel").value = "";
    $("#jy-filter-drivetrain").value = "";
    $("#jy-filter-max-price").value = "";
    $("#jy-filter-min-year").value = "";
    if ($("#jy-filter-status")) $("#jy-filter-status").value = "all";
    $("#jy-sort").value = "newest";
    loadListings();
  });

  $("#jy-open-create")?.addEventListener("click", openEditorForCreate);
  $("#jy-close-editor")?.addEventListener("click", () => { $("#jy-editor-panel").hidden = true; });
  $("#jy-cancel-editor")?.addEventListener("click", () => { $("#jy-editor-panel").hidden = true; });
  $("#jy-add-spec-row")?.addEventListener("click", () => addSpecRow());

  $("#jy-listing-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!isOwner) return;
    const submitBtn = $("#jy-save-listing");
    submitBtn.disabled = true;
    try {
      const editId = $("#jy-edit-id").value.trim();
      const specs = Array.from(document.querySelectorAll("#jy-specs-rows .jy-spec-row"))
        .map(row => {
          const [labelEl, valueEl] = row.querySelectorAll("input");
          return { label: labelEl.value.trim(), value: valueEl.value.trim() };
        })
        .filter(s => s.label && s.value);

      const payload = {
        title: $("#jy-f-title").value.trim(),
        make: $("#jy-f-make").value.trim(),
        model: $("#jy-f-model").value.trim(),
        year: Number($("#jy-f-year").value),
        price: Number($("#jy-f-price").value),
        currency: $("#jy-f-currency").value,
        mileage: Number($("#jy-f-mileage").value || 0),
        horsepower: $("#jy-f-hp").value ? Number($("#jy-f-hp").value) : null,
        drivetrain: $("#jy-f-drivetrain").value.trim(),
        fuelType: $("#jy-f-fuel").value.trim(),
        transmission: $("#jy-f-transmission").value.trim(),
        exteriorColor: $("#jy-f-color").value.trim(),
        location: $("#jy-f-location").value.trim(),
        status: $("#jy-f-status").value,
        featured: $("#jy-f-featured").checked,
        description: $("#jy-f-description").value.trim(),
        specs
      };

      let listingId = editId;
      if (editId) {
        await apiRequest(`/api/jimyass/listings/${encodeURIComponent(editId)}`, {
          method: "PATCH",
          body: JSON.stringify(payload)
        });
      } else {
        const res = await apiRequest("/api/jimyass/listings", {
          method: "POST",
          body: JSON.stringify(payload)
        });
        listingId = res.id;
      }

      if ($("#jy-f-photos").files?.length) {
        await uploadSelectedPhotos(listingId);
      }

      $("#jy-editor-panel").hidden = true;
      setGlobalStatus(`Listing "${payload.title}" saved successfully.`, "success");
      await loadListings();
    } catch (err) {
      setGlobalStatus(`Could not save listing: ${err.message}`, "error");
    } finally {
      submitBtn.disabled = false;
    }
  });

  $("#jy-seed-drafts")?.addEventListener("click", async event => {
    if (!isOwner) return;
    const btn = event.currentTarget;
    btn.disabled = true;
    try {
      const samples = [
        {
          title: "2026 JimYass GT-06 Acid Spec",
          make: "Porsche",
          model: "911 GT3 RS Weissach",
          year: 2026,
          price: 298000,
          currency: "USD",
          mileage: 1450,
          horsepower: 518,
          drivetrain: "RWD",
          fuelType: "Flat-6 4.0L NA",
          transmission: "7-Speed PDK",
          exteriorColor: "Acid Lime / Exposed Carbon",
          location: "Stockholm, SE",
          status: "draft",
          featured: true,
          description: "Track-calibrated aerodynamic spec with magnesium center-lock wheels, carbon-ceramic rotors, and full telemetry logger.",
          specs: [{ label: "0-100 km/h", value: "3.2 s" }, { label: "Redline", value: "9,000 RPM" }, { label: "Downforce", value: "860 kg @ 285 km/h" }]
        },
        {
          title: "2025 Lucid Air Sapphire Telemetry Edition",
          make: "Lucid",
          model: "Air Sapphire",
          year: 2025,
          price: 249000,
          currency: "USD",
          mileage: 3200,
          horsepower: 1234,
          drivetrain: "Tri-Motor AWD",
          fuelType: "Electric",
          transmission: "Single-Speed Direct",
          exteriorColor: "Obsidian Stealth",
          location: "Gothenburg, SE",
          status: "draft",
          featured: false,
          description: "Tri-motor torque-vectoring grand tourer in stealth obsidian finish with Alcantara track cabin and fast-charge suite.",
          specs: [{ label: "0-100 km/h", value: "1.95 s" }, { label: "Top Speed", value: "330 km/h" }, { label: "Range", value: "687 km WLTP" }]
        }
      ];
      for (const sample of samples) {
        await apiRequest("/api/jimyass/listings", { method: "POST", body: JSON.stringify(sample) });
      }
      setGlobalStatus("Loaded 2 sample draft listings into your owner garage. Publish when ready.", "success");
      await loadListings();
    } catch (err) {
      setGlobalStatus(err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("#jy-open-owner-inbox")?.addEventListener("click", async () => {
    const panel = $("#jy-owner-inbox-panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) await loadOwnerInbox();
  });
  $("#jy-close-owner-inbox")?.addEventListener("click", () => { $("#jy-owner-inbox-panel").hidden = true; });

  $("#jy-open-my-inquiries")?.addEventListener("click", async () => {
    const panel = $("#jy-my-inquiries-panel");
    panel.hidden = !panel.hidden;
    if (!panel.hidden) await loadMyInquiries();
  });
  $("#jy-close-my-inquiries")?.addEventListener("click", () => { $("#jy-my-inquiries-panel").hidden = true; });

  $("#jy-detail-close")?.addEventListener("click", closeListingDetail);
  $("#jy-detail-backdrop")?.addEventListener("click", event => {
    if (event.target === $("#jy-detail-backdrop")) closeListingDetail();
  });
  $("#jy-gallery-prev")?.addEventListener("click", () => {
    activeGalleryIndex -= 1;
    updateGalleryView();
  });
  $("#jy-gallery-next")?.addEventListener("click", () => {
    activeGalleryIndex += 1;
    updateGalleryView();
  });

  document.addEventListener("keydown", event => {
    if ($("#jy-detail-backdrop")?.hidden) return;
    if (event.key === "Escape") {
      closeListingDetail();
    } else if (event.key === "ArrowLeft" && (activeDetailListing?.photos?.length || 0) > 1) {
      activeGalleryIndex -= 1;
      updateGalleryView();
    } else if (event.key === "ArrowRight" && (activeDetailListing?.photos?.length || 0) > 1) {
      activeGalleryIndex += 1;
      updateGalleryView();
    }
  });

  $("#jy-inquiry-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!activeDetailListing) return;
    const btn = $("#jy-inq-submit");
    btn.disabled = true;
    try {
      const offerRaw = $("#jy-inq-offer").value.trim();
      const payload = {
        inquiryType: $("#jy-inq-type").value,
        offerPrice: offerRaw ? Number(offerRaw) : null,
        preferredContact: $("#jy-inq-contact").value,
        message: $("#jy-inq-message").value.trim(),
        company: $("#jy-inq-company").value
      };
      const res = await apiRequest(`/api/jimyass/listings/${encodeURIComponent(activeDetailListing.id)}/inquiries`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      setStatus($("#jy-inq-status"), res.message, "success");
      event.currentTarget.reset();
      if (isOwner) loadOwnerInbox();
    } catch (err) {
      setStatus($("#jy-inq-status"), err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("#jy-comment-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    if (!activeDetailListing) return;
    const btn = $("#jy-comment-submit");
    btn.disabled = true;
    try {
      const payload = {
        body: $("#jy-comment-body").value.trim(),
        website: $("#jy-comment-website").value
      };
      await apiRequest(`/api/jimyass/listings/${encodeURIComponent(activeDetailListing.id)}/comments`, {
        method: "POST",
        body: JSON.stringify(payload)
      });
      event.currentTarget.reset();
      setStatus($("#jy-comment-status"), "Comment posted.", "success");
      await refreshActiveComments();
    } catch (err) {
      setStatus($("#jy-comment-status"), err.message, "error");
    } finally {
      btn.disabled = false;
    }
  });

  $("#sign-out")?.addEventListener("click", async event => {
    event.currentTarget.disabled = true;
    engineAudio.stop();
    try {
      await signOut(auth);
    } catch (_) {
      // Ignore
    }
    location.replace("/");
  });
}

// ---- Auth State Bootstrap ----

initReducedMotionState();
updateMuteUi();
bindEventListeners();

onAuthStateChanged(auth, async user => {
  activeUser = user;
  isOwner = false;

  if (!user || !user.emailVerified) {
    $("#site-nav").hidden = true;
    $("#jy-app").hidden = true;
    $("#jy-auth-gate").hidden = false;
    if (user && !user.emailVerified) {
      $("#jy-gate-copy").textContent = "Please verify your email address on the main FJ website before entering JimYass 06.";
    }
    document.body.classList.remove("auth-pending");
    return;
  }

  try {
    let clientApproved = user.uid === ownerUid;
    if (!clientApproved) {
      const profile = await getDoc(doc(db, "users", user.uid));
      clientApproved = profile.exists() && profile.data().approved === true;
    }

    if (!clientApproved) {
      $("#site-nav").hidden = true;
      $("#jy-app").hidden = true;
      $("#jy-auth-gate").hidden = false;
      $("#jy-gate-copy").textContent = "Your FJ account access request is pending owner approval.";
      document.body.classList.remove("auth-pending");
      return;
    }

    // Verify backend marketplace session & authoritative owner status
    const session = await apiRequest("/api/jimyass/session");
    isOwner = Boolean(session.isOwner);

    // Reveal Ground Zero 00 nav entry for owner or active admin
    if ($("#gz-nav")) {
      let isGzAdmin = user.uid === ownerUid;
      if (!isGzAdmin) {
        try {
          isGzAdmin = (await getDoc(doc(db, "admins", user.uid))).exists();
        } catch (_) {
          isGzAdmin = false;
        }
      }
      $("#gz-nav").hidden = !isGzAdmin;
    }

    $("#site-nav").hidden = false;
    $("#jy-auth-gate").hidden = true;
    $("#jy-app").hidden = false;
    $("#jy-owner-bar").hidden = !isOwner;
    $("#jy-owner-status-filter-wrap").hidden = !isOwner;
    document.body.classList.remove("auth-pending");

    if (!reducedMotion) {
      startWindCanvas();
    } else {
      drawStaticWindFrame();
    }

    await loadListings();
    if (isOwner) {
      await loadOwnerInbox();
    }
  } catch (err) {
    $("#site-nav").hidden = true;
    $("#jy-app").hidden = true;
    $("#jy-auth-gate").hidden = false;
    $("#jy-gate-copy").textContent = err.message || "Could not verify your JimYass 06 access.";
    document.body.classList.remove("auth-pending");
  }
});
