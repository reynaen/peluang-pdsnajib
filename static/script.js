const $ = id => document.getElementById(id);
let data = null;      // hasil hitungan terakhir
let timer = null;     // animasi simulasi

const fmt = x => x !== 0 && Math.abs(x) < 0.0001 ? x.toExponential(4) : +x.toFixed(4) + "";

// Semua P(X = x) untuk x = 0..n, dihitung dalam logaritma agar aman untuk n besar
function distribusi(n, p) {
  const hasil = [];
  let lnC = 0;
  for (let x = 0; x <= n; x++) {
    if (x > 0) lnC += Math.log((n - x + 1) / x);
    if (p === 0) hasil.push(x === 0 ? 1 : 0);
    else if (p === 1) hasil.push(x === n ? 1 : 0);
    else hasil.push(Math.exp(lnC + x * Math.log(p) + (n - x) * Math.log1p(-p)));
  }
  return hasil;
}

function kombinasi(n, k) {
  let c = 1n;
  for (let i = 1; i <= k; i++) c = c * BigInt(n - k + i) / BigInt(i);
  const s = c.toString();
  return s.length <= 15 ? s : `${s[0]}.${s.slice(1, 5)} × 10<sup>${s.length - 1}</sup>`;
}

const pecahan = (a, b) => `<span class="pecahan"><span>${a}</span><span>${b}</span></span>`;
const blok = (judul, isi) => `<div class="langkah"><h3>${judul}</h3><div class="rumus">${isi}</div></div>`;

function tampilLangkah({ n, p, k, pmf, pk, cdf, atas }) {
  const q = +(1 - p).toFixed(10);
  const suku = k <= 6
    ? pmf.slice(0, k + 1).map(fmt).join(" + ")
    : `${fmt(pmf[0])} + ${fmt(pmf[1])} + … + ${fmt(pk)}`;
  $("langkah").innerHTML =
    blok("1. Diketahui", `n = ${n}, p = ${p}, k = ${k}, q = 1 − p = ${q}`) +
    blok("2. Rumus", `P(X = k) = C(n, k) · p<sup>k</sup> · q<sup>n−k</sup>`) +
    blok("3. Koefisien kombinasi",
      `C(${n}, ${k}) = ${pecahan(`${n}!`, `${k}! · (${n} − ${k})!`)} = ${pecahan(`${n}!`, `${k}! · ${n - k}!`)} = ${kombinasi(n, k)}`) +
    blok("4. Perpangkatan", `p<sup>k</sup> = ${p}<sup>${k}</sup> = ${fmt(p ** k)}<br>q<sup>n−k</sup> = ${q}<sup>${n - k}</sup> = ${fmt(q ** (n - k))}`) +
    blok("5. Substitusi", `P(X = ${k}) = ${kombinasi(n, k)} × ${p}<sup>${k}</sup> × ${q}<sup>${n - k}</sup> = <b>${fmt(pk)}</b>`) +
    blok("6. Peluang kumulatif", `P(X ≤ ${k}) = ${suku} = <b>${fmt(cdf)}</b><br>P(X ≥ ${k}) = <b>${fmt(atas)}</b>`) +
    blok("7. Ukuran statistik", `μ = n·p = ${fmt(n * p)}<br>σ² = n·p·q = ${fmt(n * p * q)}<br>σ = √σ² = ${fmt(Math.sqrt(n * p * q))}`) +
    blok("Kesimpulan", `Peluang tepat ${k} sukses dari ${n} percobaan = ${+(pk * 100).toFixed(4)}%`);
}

// Grafik batang di canvas; garis = nilai teori (opsional)
function gambar(canvas, nilai, pilih, garis) {
  const w = canvas.clientWidth, h = canvas.clientHeight, r = devicePixelRatio || 1;
  if (!w) return;
  canvas.width = w * r; canvas.height = h * r;
  const g = canvas.getContext("2d");
  g.scale(r, r);
  const kiri = 48, bawah = 24, atas = 10;
  const maks = Math.max(...nilai, ...(garis || []), 1e-9);
  const lebar = (w - kiri) / nilai.length, tinggi = h - bawah - atas;
  const y = v => atas + tinggi * (1 - v / maks);
  g.font = "11px sans-serif"; g.strokeStyle = "#334155"; g.fillStyle = "#94a3b8";
  for (let i = 0; i <= 4; i++) {
    const v = maks * i / 4;
    g.beginPath(); g.moveTo(kiri, y(v)); g.lineTo(w, y(v)); g.stroke();
    g.fillText(v.toFixed(3), 4, y(v) + 4);
  }
  const lompat = Math.ceil(nilai.length / ((w - kiri) / 30));
  nilai.forEach((v, i) => {
    g.fillStyle = i === pilih ? "#f59e0b" : "#22d3ee";
    g.fillRect(kiri + i * lebar + lebar * 0.1, y(v), Math.max(lebar * 0.8, 1), atas + tinggi - y(v));
    if (i % lompat === 0) { g.fillStyle = "#94a3b8"; g.fillText(i, kiri + i * lebar + lebar / 2 - 4, h - 8); }
  });
  if (garis) {
    g.strokeStyle = "#f59e0b"; g.lineWidth = 2; g.beginPath();
    garis.forEach((v, i) => g[i ? "lineTo" : "moveTo"](kiri + i * lebar + lebar / 2, y(v)));
    g.stroke();
  }
}

function deretKumulatif(pmf) {
  let s = 0;
  return pmf.map(v => s = Math.min(1, s + v));
}

function gambarDiagram() {
  if (data) gambar($("grafik"), $("kumulatif").checked ? deretKumulatif(data.pmf) : data.pmf, data.k);
}

function resetSimulasiDanSoal() {
  clearInterval(timer);
  $("mulai").disabled = false;
  $("titik").innerHTML = "";
  $("statSim").textContent = "Belum dijalankan.";
  $("grafikSim").width = 0;
  $("teksSoal").textContent = "";
  $("jawaban").hidden = $("lihat").hidden = true;
}

function hitung(e) {
  if (e) e.preventDefault();
  const nilai = ["n", "p", "k"].map(id => $(id).value.trim());
  const [n, p, k] = nilai.map(Number);
  let pesan = "";
  if (nilai.includes("")) pesan = "Semua nilai wajib diisi.";
  else if (!Number.isInteger(n) || n < 1 || n > 1000) pesan = "n harus bilangan bulat 1 sampai 1000.";
  else if (!(p >= 0 && p <= 1)) pesan = "p harus di antara 0 dan 1.";
  else if (!Number.isInteger(k) || k < 0 || k > n) pesan = "k harus bilangan bulat 0 sampai n.";
  $("error").textContent = pesan;
  if (pesan) return;

  const pmf = distribusi(n, p);
  const jumlah = arr => Math.min(1, arr.reduce((a, b) => a + b, 0));
  data = { n, p, k, pmf, pk: pmf[k], cdf: jumlah(pmf.slice(0, k + 1)), atas: jumlah(pmf.slice(k)) };

  $("rPmf").textContent = fmt(data.pk);
  $("rCdf").textContent = fmt(data.cdf);
  $("rMean").textContent = fmt(n * p);
  resetSimulasiDanSoal();
  tampilLangkah(data);
  gambarDiagram();
}

function simulasi() {
  const { n, p, k, pmf } = data, total = 1000;
  const frek = Array(n + 1).fill(0);
  let selesai = 0;
  $("mulai").disabled = true;
  clearInterval(timer);
  timer = setInterval(() => {
    let terakhir;
    for (let e = 0; e < 20; e++) {
      terakhir = Array.from({ length: n }, () => Math.random() < p);
      frek[terakhir.filter(Boolean).length]++;
      selesai++;
    }
    $("titik").innerHTML = terakhir.slice(0, 200).map(s => `<i class="${s ? "ok" : ""}"></i>`).join("");
    $("statSim").textContent =
      `${selesai} eksperimen | X = ${k} muncul ${frek[k]} kali = ${fmt(frek[k] / selesai)} (teori ${fmt(pmf[k])})`;
    gambar($("grafikSim"), frek.map(f => f / selesai), k, pmf);
    if (selesai >= total) { clearInterval(timer); $("mulai").disabled = false; }
  }, 80);
}

async function buatSoal() {
  const d = data, tombol = $("buatSoal");
  tombol.disabled = true;
  tombol.textContent = "Sedang membuat…";
  $("jawaban").hidden = $("lihat").hidden = true;
  try {
    const res = await fetch("/buat-soal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ n: d.n, p: d.p, k: d.k })
    });
    const isi = await res.json();
    if (!res.ok) throw new Error(isi.error);
    if (d !== data) return;   // nilai sudah diganti saat menunggu
    $("teksSoal").textContent = isi.soal;
    $("jawaban").textContent = `Jawaban: P(X = ${d.k}) = ${fmt(isi.pmf)}. Penyelesaiannya ada di tab Langkah.`;
    $("lihat").hidden = false;
  } catch (err) {
    $("teksSoal").textContent = "Gagal: " + err.message;
  } finally {
    tombol.disabled = false;
    tombol.textContent = "Buat Soal dengan AI";
  }
}

$("form").addEventListener("submit", hitung);
$("geser").addEventListener("input", e => $("p").value = e.target.value);
$("p").addEventListener("input", e => $("geser").value = e.target.value);
$("kumulatif").addEventListener("change", gambarDiagram);
$("mulai").addEventListener("click", simulasi);
$("buatSoal").addEventListener("click", buatSoal);
$("lihat").addEventListener("click", () => $("jawaban").hidden = false);
window.addEventListener("resize", gambarDiagram);

$("grafik").addEventListener("pointermove", e => {
  const x = e.offsetX - 48, lebar = (e.target.clientWidth - 48) / (data.n + 1);
  const i = Math.floor(x / lebar);
  if (i < 0 || i > data.n) return;
  const kum = $("kumulatif").checked;
  const v = kum ? deretKumulatif(data.pmf)[i] : data.pmf[i];
  $("infoGrafik").textContent = `P(X ${kum ? "≤" : "="} ${i}) = ${fmt(v)}`;
});

document.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => {
  document.querySelectorAll(".tab, .panel").forEach(el => el.classList.remove("aktif"));
  t.classList.add("aktif");
  $(t.dataset.tab).classList.add("aktif");
  gambarDiagram();
}));

hitung();
