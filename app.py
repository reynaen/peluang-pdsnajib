import os
from math import comb

from flask import Flask, jsonify, request
from google import genai

# Taruh index.html, style.css, script.js buatanmu di folder "static"
app = Flask(__name__, static_folder="static", static_url_path="")
MODEL = os.getenv("GEMINI_MODEL", "gemini-3.8-flash")


def pmf(n, p, k):
    return comb(n, k) * p**k * (1 - p) ** (n - k)


@app.get("/")
def index():
    return app.send_static_file("index.html")


@app.post("/buat-soal")
def buat_soal():
    data = request.get_json(silent=True) or {}
    try:
        n, p, k = float(data["n"]), float(data["p"]), float(data["k"])
        if not (n.is_integer() and k.is_integer() and 1 <= n <= 1000
                and 0 <= k <= n and 0 <= p <= 1):
            raise ValueError
        n, k = int(n), int(k)
    except (KeyError, TypeError, ValueError):
        return jsonify(error="Input tidak valid: n 1-1000, p 0-1, k 0-n"), 400

    # Angka dihitung di sini, AI hanya menyusun cerita
    peluang = pmf(n, p, k)
    kumulatif = min(1.0, sum(pmf(n, p, i) for i in range(k + 1)))

    prompt = (
        "Buat satu soal cerita distribusi binomial dalam Bahasa Indonesia "
        f"dengan n={n}, p={p}, k={k}. Yang ditanyakan adalah P(X = {k}), "
        "yaitu peluang tepat k sukses. Jangan tulis jawaban atau pembahasan."
    )
    try:
        client = genai.Client()  # membaca GEMINI_API_KEY
        soal = client.models.generate_content(model=MODEL, contents=prompt).text
        if not soal:
            raise RuntimeError("jawaban AI kosong")
    except Exception:
        app.logger.exception("Gagal memanggil AI")
        return jsonify(error="AI gagal membuat soal, cek API key atau koneksi"), 502

    return jsonify(soal=soal, pmf=peluang, cdf=kumulatif,
                   mean=n * p, varians=n * p * (1 - p))


if __name__ == "__main__":
    app.run(debug=True)
