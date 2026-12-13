const UINT32_MAX = 0xffffffff;
const UINT32_LIMIT = UINT32_MAX - (UINT32_MAX % 2);

export function fairCoinOutcome(randomSource = null) {
    const source = randomSource || ((() => {
        const values = new Uint32Array(1);
        globalThis.crypto.getRandomValues(values);
        return values[0];
    }));
    while (true) {
        const value = source() >>> 0;
        if (value < UINT32_LIMIT) return value & 1 ? "tails" : "heads";
    }
}

export function fairCoinIndex(randomSource = null) {
    return fairCoinOutcome(randomSource) === "tails" ? 1 : 0;
}

const root = typeof document !== "undefined" ? document.getElementById("coin-toss-root") : null;
if (root) {
    const coin = document.getElementById("coin");
    const coinWrap = document.getElementById("coin-wrap");
    const tossButton = document.getElementById("coin-toss-button");
    const result = document.getElementById("coin-result");
    const muteButton = document.getElementById("coin-mute");
    const speedInput = document.getElementById("coin-speed");
    const reducedMotionInput = document.getElementById("coin-reduced-motion");
    const headsInput = document.getElementById("heads-label");
    const tailsInput = document.getElementById("tails-label");
    const themeButtons = [...document.querySelectorAll("[data-theme]")];
    const historyList = document.getElementById("coin-history-list");
    const headsCount = document.getElementById("heads-count");
    const tailsCount = document.getElementById("tails-count");
    const shareButton = document.getElementById("coin-share");
    const shareStatus = document.getElementById("coin-share-status");

    const params = new URLSearchParams(window.location.search);
    let headsLabel = cleanLabel(params.get("heads") || params.get("h"), "HEADS");
    let tailsLabel = cleanLabel(params.get("tails") || params.get("t"), "TAILS");
    let theme = ["standard", "currency", "emoji"].includes(params.get("theme")) ? params.get("theme") : "standard";
    let speed = ["0", "1", "2"].includes(params.get("speed")) ? params.get("speed") : "1";
    let muted = params.get("sound") === "off";
    let reducedMotion = params.get("motion") === "on" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let tossing = false;
    let history = readHistory();

    function cleanLabel(value, fallback) {
        const cleaned = String(value || "").replace(/[<>]/g, "").trim();
        return (cleaned || fallback).slice(0, 16);
    }

    function readHistory() {
        try {
            const value = JSON.parse(sessionStorage.getItem("fjCoinTossHistory") || "[]");
            return Array.isArray(value) ? value.slice(0, 50) : [];
        } catch {
            return [];
        }
    }

    function saveHistory() {
        try {
            sessionStorage.setItem("fjCoinTossHistory", JSON.stringify(history));
        } catch {
            // Session history remains available for the lifetime of the page.
        }
    }

    function applyLabels() {
        headsInput.value = headsLabel;
        tailsInput.value = tailsLabel;
        document.querySelectorAll("[data-heads-label]").forEach(element => { element.textContent = headsLabel; });
        document.querySelectorAll("[data-tails-label]").forEach(element => { element.textContent = tailsLabel; });
        coin.dataset.theme = theme;
        document.body.dataset.coinTheme = theme;
        const headsMark = coin.querySelector(".coin-mark-heads");
        const tailsMark = coin.querySelector(".coin-mark-tails");
        if (theme === "currency") {
            headsMark.textContent = "$";
            tailsMark.textContent = "€";
        } else if (theme === "emoji") {
            headsMark.textContent = "";
            tailsMark.textContent = "";
        } else {
            headsMark.textContent = "FJ";
            tailsMark.textContent = "07";
        }
    }

    function applySettings() {
        applyLabels();
        speedInput.value = speed;
        reducedMotionInput.checked = reducedMotion;
        muteButton.setAttribute("aria-pressed", String(muted));
        muteButton.textContent = muted ? "×" : "♪";
        muteButton.setAttribute("aria-label", muted ? "Enable coin sound" : "Mute coin sound");
        themeButtons.forEach(button => button.setAttribute("aria-pressed", String(button.dataset.theme === theme)));
        coin.classList.toggle("reduced-motion", reducedMotion);
        coinWrap.classList.toggle("reduced-motion", reducedMotion);
    }

    function renderHistory() {
        const counts = { heads: 0, tails: 0 };
        history.forEach(entry => { if (entry.result === "heads" || entry.result === "tails") counts[entry.result] += 1; });
        headsCount.textContent = counts.heads;
        tailsCount.textContent = counts.tails;
        historyList.replaceChildren();
        history.slice(0, 12).forEach((entry, index) => {
            const item = document.createElement("li");
            const label = document.createElement("span");
            const time = document.createElement("time");
            label.textContent = entry.result === "heads" ? headsLabel : tailsLabel;
            time.textContent = entry.time || String(index + 1).padStart(2, "0");
            item.append(label, time);
            historyList.append(item);
        });
    }

    function coinTone() {
        if (muted) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        if (!AudioContext) return;
        const context = new AudioContext();
        const now = context.currentTime;
        [880, 1320, 1760].forEach((frequency, index) => {
            const oscillator = context.createOscillator();
            const gain = context.createGain();
            oscillator.type = "triangle";
            oscillator.frequency.setValueAtTime(frequency, now);
            oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.72, now + 0.12);
            gain.gain.setValueAtTime(index === 0 ? 0.055 : 0.025, now);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
            oscillator.connect(gain).connect(context.destination);
            oscillator.start(now);
            oscillator.stop(now + 0.17);
        });
    }

    async function tossCoin() {
        if (tossing) return;
        tossing = true;
        tossButton.disabled = true;
        result.textContent = "FLIPPING";
        coin.setAttribute("aria-label", "Coin flipping");
        coinTone();

        const outcome = fairCoinOutcome();
        const duration = reducedMotion ? 80 : [850, 1500, 2300][Number(speed)];
        const turns = reducedMotion ? 0 : [3, 5, 7][Number(speed)];
        const endAngle = outcome === "heads" ? 0 : 180;

        if (reducedMotion) {
            coin.style.transform = `rotateY(${endAngle}deg)`;
        } else if (coin.animate) {
            await coin.animate([
                { transform: "rotateX(0deg) rotateY(0deg) translateY(0)", offset: 0 },
                { transform: `rotateX(${turns * 180}deg) rotateY(${turns * 360}deg) translateY(-70px)`, offset: 0.48 },
                { transform: `rotateX(${turns * 360}deg) rotateY(${turns * 360 + endAngle}deg) translateY(0)`, offset: 1 }
            ], { duration, easing: "cubic-bezier(.16,.72,.19,1)" }).finished;
            coin.style.transform = `rotateX(0deg) rotateY(${endAngle}deg)`;
        } else {
            await new Promise(resolve => setTimeout(resolve, duration));
            coin.style.transform = `rotateY(${endAngle}deg)`;
        }

        const label = outcome === "heads" ? headsLabel : tailsLabel;
        result.textContent = label;
        coin.setAttribute("aria-label", `Coin showing ${outcome}: ${label}`);
        history.unshift({
            result: outcome,
            time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" })
        });
        history = history.slice(0, 50);
        saveHistory();
        renderHistory();
        tossButton.disabled = false;
        tossing = false;
    }

    function setTheme(nextTheme) {
        theme = nextTheme;
        applySettings();
        updateUrl(false);
    }

    function updateUrl(push) {
        const url = new URL(window.location.href);
        url.search = "";
        url.searchParams.set("heads", headsLabel);
        url.searchParams.set("tails", tailsLabel);
        url.searchParams.set("theme", theme);
        url.searchParams.set("speed", speed);
        url.searchParams.set("sound", muted ? "off" : "on");
        url.searchParams.set("motion", reducedMotion ? "on" : "off");
        if (push) window.history.pushState({}, "", url);
    }

    tossButton.addEventListener("click", tossCoin);
    muteButton.addEventListener("click", () => {
        muted = !muted;
        applySettings();
        updateUrl(false);
    });
    speedInput.addEventListener("input", () => {
        speed = speedInput.value;
        updateUrl(false);
    });
    reducedMotionInput.addEventListener("change", () => {
        reducedMotion = reducedMotionInput.checked;
        applySettings();
        updateUrl(false);
    });
    headsInput.addEventListener("input", () => {
        headsLabel = cleanLabel(headsInput.value, "HEADS");
        applyLabels();
        renderHistory();
        updateUrl(false);
    });
    tailsInput.addEventListener("input", () => {
        tailsLabel = cleanLabel(tailsInput.value, "TAILS");
        applyLabels();
        renderHistory();
        updateUrl(false);
    });
    themeButtons.forEach(button => button.addEventListener("click", () => setTheme(button.dataset.theme)));
    document.getElementById("coin-clear-history").addEventListener("click", () => {
        history = [];
        saveHistory();
        renderHistory();
    });
    shareButton.addEventListener("click", async () => {
        updateUrl(false);
        const current = new URL(window.location.href);
        const latest = history[0];
        if (latest) current.searchParams.set("result", latest.result);
        const text = `CoinToss 07 — ${latest ? (latest.result === "heads" ? headsLabel : tailsLabel) : "make the toss"}\n${current.toString()}`;
        try {
            if (navigator.share) await navigator.share({ title: "CoinToss 07", text, url: current.toString() });
            else if (navigator.clipboard) await navigator.clipboard.writeText(current.toString());
            else throw new Error("Clipboard unavailable");
            shareStatus.textContent = navigator.share ? "Share sheet opened." : "Link copied.";
        } catch (error) {
            if (error && error.name === "AbortError") {
                shareStatus.textContent = "";
            } else {
                shareStatus.textContent = "Copy the address from this page.";
            }
        }
    });

    const sharedResult = params.get("result");
    if (sharedResult === "heads" || sharedResult === "tails") {
        const angle = sharedResult === "heads" ? 0 : 180;
        coin.style.transform = `rotateY(${angle}deg)`;
        coin.setAttribute("aria-label", `Coin showing ${sharedResult}: ${sharedResult === "heads" ? headsLabel : tailsLabel}`);
        result.textContent = sharedResult === "heads" ? headsLabel : tailsLabel;
    }
    applySettings();
    renderHistory();
}
