const $ = (id) => document.getElementById(id);

// All encoding and PNG rendering happens in wasm/barcodes.wasm (Rust, see barcodes/).
const { instance } = await WebAssembly.instantiate(await (await fetch("wasm/barcodes.wasm")).arrayBuffer());
const wasm = instance.exports;
const SYMBOLOGIES = { az: [0, 8, 2], qr: [1, 8, 4], dc: [2, 10, 4], hx: [3, 8, 4] }; // id, scale, quiet zone
const enc = new TextEncoder(), dec = new TextDecoder();

let error = "";
function drawSymbol(canvas, key, text) {
    const [id, scale, quiet] = SYMBOLOGIES[key];
    const bytes = enc.encode(text);
    const ptr = wasm.input(bytes.length);
    new Uint8Array(wasm.memory.buffer, ptr, bytes.length).set(bytes); // read memory.buffer after input(): it may grow
    const n = wasm.render(id, scale, quiet);
    const out = new Uint8Array(wasm.memory.buffer, wasm.output(), Math.abs(n)).slice();
    if (n < 0) { error = dec.decode(out); return Promise.resolve(false); }
    return createImageBitmap(new Blob([out], { type: "image/png" })).then((bmp) => {
        canvas.width = bmp.width;
        canvas.height = bmp.height;
        canvas.getContext("2d").drawImage(bmp, 0, 0);
        return true;
    });
}

function payload() {
    const tail = $("enter").checked ? "\n" : "";
    return $("username").value + "\t" + $("password").value + tail;
}

async function draw() {
    const empty = !$("username").value && !$("password").value;
    const text = payload();
    const keys = Object.keys(SYMBOLOGIES);
    error = "";
    const results = await Promise.all(keys.map((k) => drawSymbol($(k), k, text)));
    let failed = 0;
    keys.forEach((id, i) => {
        const ok = results[i];
        const card = $(id).closest(".card-code");
        card.classList.toggle("empty", empty);
        card.querySelector("button").disabled = empty || !ok;
        if (!ok) { failed++; $(id).getContext("2d").clearRect(0, 0, $(id).width, $(id).height); }
    });
    $("status").textContent = empty ? "Type a username and password to get started."
        : failed ? `${failed} symbology(ies) can't encode this text. ${error}` : "";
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
