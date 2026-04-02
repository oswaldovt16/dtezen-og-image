const express = require("express");
const puppeteer = require("puppeteer");

const app = express();
app.use(express.json());

// Genera las iniciales a partir del nombre de la empresa
function getInitials(name) {
  return name
    .split(" ")
    .filter((w) => w.length > 2)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// HTML de la share image — misma que diseñamos
function buildHTML({ empresa, numero, validez, logoUrl }) {
  const iniciales = getInitials(empresa);
  const logoBlock = logoUrl
    ? `<img src="${logoUrl}" alt="Logo" style="width:72px;height:72px;object-fit:contain;border-radius:10px;"/>`
    : `<div class="initials">${iniciales}</div>`;

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="UTF-8"/>
<style>
  * { margin:0; padding:0; box-sizing:border-box; }
  body {
    width: 1200px;
    height: 630px;
    background: #0F172A;
    font-family: 'Helvetica Neue', Arial, sans-serif;
    overflow: hidden;
    position: relative;
  }

  /* Borde izquierdo azul */
  .accent-border {
    position: absolute;
    left: 0; top: 0;
    width: 8px; height: 630px;
    background: #2563EB;
  }

  /* Dot grid esquina derecha */
  .dot-grid {
    position: absolute;
    right: 60px; top: 60px;
    display: grid;
    grid-template-columns: repeat(6, 20px);
    grid-template-rows: repeat(7, 20px);
    gap: 12px;
    opacity: 0.12;
  }
  .dot { width: 4px; height: 4px; border-radius: 50%; background: #60A5FA; }

  /* Card principal */
  .card {
    position: absolute;
    left: 72px; top: 72px;
    width: 1056px; height: 420px;
    background: #1E293B;
    border: 1px solid #334155;
    border-radius: 16px;
    padding: 56px 64px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
  }

  .card-top {
    display: flex;
    align-items: flex-start;
    gap: 40px;
  }

  /* Iniciales fallback */
  .initials {
    width: 96px; height: 96px;
    background: #2563EB;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 36px;
    font-weight: 700;
    color: #fff;
    flex-shrink: 0;
  }

  /* Logo real */
  img {
    width: 96px; height: 96px;
    object-fit: contain;
    border-radius: 14px;
    background: #0F172A;
    flex-shrink: 0;
  }

  .info { flex: 1; padding-top: 4px; }

  .empresa-name {
    font-size: 36px;
    font-weight: 700;
    color: #F1F5F9;
    letter-spacing: -0.5px;
    line-height: 1.2;
    margin-bottom: 14px;
  }

  .accent-line {
    width: 280px; height: 3px;
    background: #2563EB;
    border-radius: 2px;
    margin-bottom: 28px;
  }

  .meta-grid {
    display: flex;
    gap: 56px;
  }

  .meta-item { display: flex; flex-direction: column; gap: 4px; }

  .meta-label {
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.12em;
    text-transform: uppercase;
    color: #475569;
  }

  .meta-value {
    font-size: 20px;
    font-weight: 600;
    color: #94A3B8;
  }

  /* CTA button */
  .cta {
    position: absolute;
    right: 64px;
    top: 50%;
    transform: translateY(-50%);
    background: #2563EB;
    color: #fff;
    font-size: 18px;
    font-weight: 600;
    padding: 18px 40px;
    border-radius: 999px;
    white-space: nowrap;
  }

  /* Footer powered by */
  .card-footer {
    display: flex;
    align-items: center;
    gap: 10px;
    border-top: 1px solid #334155;
    padding-top: 20px;
  }

  .icon-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 3px;
    width: 22px; height: 22px;
  }

  .icon-sq {
    border-radius: 2px;
  }

  .powered-text {
    font-size: 15px;
    color: #475569;
  }

  .powered-brand {
    font-size: 15px;
    font-weight: 700;
    color: #2563EB;
  }
</style>
</head>
<body>

  <div class="accent-border"></div>

  <div class="dot-grid">
    ${Array(42).fill('<div class="dot"></div>').join("")}
  </div>

  <div class="card">
    <div class="card-top" style="position:relative;">
      ${logoBlock}
      <div class="info">
        <div class="empresa-name">${empresa}</div>
        <div class="accent-line"></div>
        <div class="meta-grid">
          <div class="meta-item">
            <span class="meta-label">Cotización</span>
            <span class="meta-value">#${numero}</span>
          </div>
          <div class="meta-item">
            <span class="meta-label">Válida hasta</span>
            <span class="meta-value">${validez}</span>
          </div>
        </div>
      </div>
      <div class="cta">Ver cotización →</div>
    </div>

    <div class="card-footer">
      <div class="icon-grid">
        <div class="icon-sq" style="background:#F1F5F9;"></div>
        <div class="icon-sq" style="background:#2563EB;"></div>
        <div class="icon-sq" style="background:#2563EB;"></div>
        <div class="icon-sq" style="background:#475569;"></div>
      </div>
      <span class="powered-text">Powered by</span>
      <span class="powered-brand">DTEzen</span>
    </div>
  </div>

</body>
</html>`;
}

// ── ENDPOINT PRINCIPAL ──
// POST /generate-og
// Body: { empresa, numero, validez, logoUrl (opcional) }
app.post("/generate-og", async (req, res) => {
  const { empresa, numero, validez, logoUrl } = req.body;

  if (!empresa || !numero || !validez) {
    return res.status(400).json({ error: "Faltan campos: empresa, numero, validez" });
  }

  let browser;
  try {
    browser = await puppeteer.launch({
      headless: "new",
      args: [
        "--no-sandbox",
        "--disable-setuid-sandbox",
        "--disable-dev-shm-usage",
        "--disable-gpu",
      ],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1200, height: 630, deviceScaleFactor: 1 });
    await page.setContent(buildHTML({ empresa, numero, validez, logoUrl }), {
      waitUntil: "networkidle0",
    });

    const screenshot = await page.screenshot({ type: "png" });

    res.set("Content-Type", "image/png");
    res.set("Content-Disposition", `inline; filename="og-${numero}.png"`);
    res.send(screenshot);
  } catch (err) {
    console.error("Error generando imagen:", err);
    res.status(500).json({ error: "Error interno al generar imagen" });
  } finally {
    if (browser) await browser.close();
  }
});

// Health check para Render
app.get("/health", (req, res) => res.json({ status: "ok" }));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log(`Servidor corriendo en puerto ${PORT}`));
