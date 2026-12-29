const $ = (id) => document.getElementById(id);

// Matrix rasteriser compiled to WebAssembly (see tools/build-wasm.js); falls back to plain JS.
let wasm = null;
try {
    const bytes = await (await fetch("wasm/raster.wasm")).arrayBuffer();
    wasm = (await WebAssembly.instantiate(bytes)).instance.exports;
} catch (e) {
    console.warn("WASM unavailable, using JS rasteriser", e);
}

const FG = 0xff000000, BG = 0xffffffff; // little-endian RGBA

function rasterWasm(mat, n, scale, quiet) {
    const size = (n + 2 * quiet) * scale;
    const srcLen = n * n, dstOff = (srcLen + 3) & ~3;
    const need = dstOff + size * size * 4;
    const mem = wasm.memory;
    if (mem.buffer.byteLength < need) mem.grow(Math.ceil((need - mem.buffer.byteLength) / 65536));
    const bytes = new Uint8Array(mem.buffer, 0, srcLen);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) bytes[y * n + x] = mat[y][x] ? 1 : 0;
    wasm.render(0, n, scale, quiet, dstOff, FG, BG);
    return new Uint8ClampedArray(mem.buffer.slice(dstOff, dstOff + size * size * 4));
}

function rasterJs(mat, n, scale, quiet) {
    const size = (n + 2 * quiet) * scale, px = new Uint32Array(size * size);
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
        const cx = ((x / scale) | 0) - quiet, cy = ((y / scale) | 0) - quiet;
        px[y * size + x] = cx >= 0 && cx < n && cy >= 0 && cy < n && mat[cy][cx] ? FG : BG;
    }
    return new Uint8ClampedArray(px.buffer);
}

function drawMatrix(canvas, mat, quiet) {
    const n = mat.length;
    if (!n) return false;
    const scale = Math.max(1, Math.floor(600 / (n + 2 * quiet)));
    const size = (n + 2 * quiet) * scale;
    const data = (wasm ? rasterWasm : rasterJs)(mat, n, scale, quiet);
    canvas.width = canvas.height = size;
    canvas.getContext("2d").putImageData(new ImageData(data, size, size), 0, 0);
    return true;
}

function drawBwip(canvas, bcid, text) {
    try {
        bwipjs.toCanvas(canvas, { bcid, text, scale: 10, padding: 4, backgroundcolor: "FFFFFF" });
        return true;
    } catch (e) {
        return false;
    }
}

function payload() {
    const tail = $("enter").checked ? "\n" : "";
    return $("username").value + "\t" + $("password").value + tail;
}

function draw() {
    const empty = !$("username").value && !$("password").value;
    const text = payload();
    // Aztec's encoder wants UTF-8 bytes as a binary string
    const utf8 = unescape(encodeURIComponent(text));
    const results = {
        az: drawMatrix($("az"), aztec(utf8, 23), 2),
        qr: drawMatrix($("qr"), quickresponse(text, "A", -3), 4),
        dc: drawBwip($("dc"), "dotcode", text),
        hx: drawBwip($("hx"), "hanxin", text),
    };
    let failed = 0;
    for (const [id, ok] of Object.entries(results)) {
        const card = $(id).closest(".card-code");
        card.classList.toggle("empty", empty);
        card.querySelector("button").disabled = empty || !ok;
        if (!ok) { failed++; $(id).getContext("2d").clearRect(0, 0, $(id).width, $(id).height); }
    }
    $("status").textContent = empty ? "Type a username and password to get started."
        : failed ? `${failed} symbology(ies) can't fit this text.` : "";
}

let timer;
for (const id of ["username", "password", "enter"]) {
    $(id).addEventListener("input", () => { clearTimeout(timer); timer = setTimeout(draw, 60); });
}

$("reveal").addEventListener("click", (e) => {
    const show = $("password").type === "password";
    $("password").type = show ? "text" : "password";
    e.currentTarget.textContent = show ? "Hide" : "Show";
    e.currentTarget.setAttribute("aria-pressed", show);
});

$("theme").addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.dataset.bsTheme === "dark" ? "light" : "dark";
    root.dataset.bsTheme = next;
    localStorage.setItem("theme", next);
});

document.querySelectorAll("[data-download]").forEach((btn) => btn.addEventListener("click", () => {
    const a = document.createElement("a");
    a.href = $(btn.dataset.download).toDataURL("image/png");
    a.download = `login-${btn.dataset.download}.png`;
    a.click();
}));

draw();
