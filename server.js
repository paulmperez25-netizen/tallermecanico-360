require("dotenv").config();
const express = require("express");
const fs = require("fs");
const path = require("path");
const nodemailer = require("nodemailer");

const app = express();
const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, "data.json");

app.use(express.json());
app.use(express.static(path.join(__dirname, "..", "public")));

const seedData = {
  parts: [
    { id: 1, sku: "FR-101", name: "Pastillas de Freno Cerámicas", category: "Frenos", price: 45.0, stock: 12, image: "/images/pastillas.svg" },
    { id: 2, sku: "AC-204", name: "Aceite Sintético 5W-30 (4L)", category: "Lubricantes", price: 38.5, stock: 20, image: "/images/aceite.svg" },
    { id: 3, sku: "BU-309", name: "Kit Bujías Iridium (x4)", category: "Encendido", price: 52.0, stock: 8, image: "/images/bujias.svg" },
    { id: 4, sku: "FI-412", name: "Filtro de Aire Alto Flujo", category: "Filtración", price: 24.0, stock: 15, image: "/images/filtro.svg" },
    { id: 5, sku: "DI-501", name: "Discos de Freno Ventilados", category: "Frenos", price: 78.0, stock: 10, image: "/images/discos.svg" },
    { id: 6, sku: "FO-502", name: "Filtro de Aceite Blindado", category: "Filtración", price: 14.5, stock: 25, image: "/images/filtro_aceite.svg" },
    { id: 7, sku: "BA-503", name: "Batería 12V 65Ah Libre Mantenimiento", category: "Eléctrico", price: 115.0, stock: 6, image: "/images/bateria.svg" },
    { id: 8, sku: "CO-504", name: "Correa de Distribución Reforzada", category: "Motor", price: 49.0, stock: 14, image: "/images/correa.svg" },
    { id: 9, sku: "BO-505", name: "Bomba de Agua Automotriz", category: "Refrigeración", price: 64.0, stock: 9, image: "/images/bomba_agua.svg" },
    { id: 10, sku: "AM-506", name: "Amortiguadores Delanteros (Par)", category: "Suspensión", price: 132.0, stock: 7, image: "/images/amortiguadores.svg" },
    { id: 11, sku: "RO-507", name: "Rodamiento de Masa / Rueda", category: "Suspensión", price: 42.0, stock: 16, image: "/images/rodamiento.svg" },
    { id: 12, sku: "EM-508", name: "Kit de Embrague Completo", category: "Transmisión", price: 168.0, stock: 5, image: "/images/embrague.svg" },
    { id: 13, sku: "TE-509", name: "Termostato con Empaque", category: "Refrigeración", price: 21.0, stock: 18, image: "/images/termostato.svg" },
    { id: 14, sku: "AL-510", name: "Alternador 12V 110A", category: "Eléctrico", price: 145.0, stock: 4, image: "/images/alternador.svg" },
    { id: 15, sku: "LI-511", name: "Refrigerante Concentrado Verde (4L)", category: "Fluidos", price: 26.5, stock: 22, image: "/images/refrigerante.svg" }
  ],
  appointments: [],
  orders: [],
  payments: [],
  email_logs: []
};

function readDb() {
  if (!fs.existsSync(DB_PATH)) {
    fs.writeFileSync(DB_PATH, JSON.stringify(seedData, null, 2));
  }
  return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
}

function writeDb(data) {
  fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2));
}

async function generateSummary(symptoms) {
  const s = (symptoms || "").toLowerCase();
  const tags = [];
  if (s.includes("freno") || s.includes("chill") || s.includes("vibr")) tags.push("Sistema de frenos / discos");
  if (s.includes("humo") || s.includes("aceite") || s.includes("fuga")) tags.push("Fuga o combustión de aceite");
  if (s.includes("ruido") || s.includes("golpe") || s.includes("susp")) tags.push("Suspensión / tren delantero");
  if (s.includes("arranc") || s.includes("bater") || s.includes("luz")) tags.push("Sistema eléctrico / encendido");
  if (!tags.length) tags.push("Revisión mecánica general y diagnóstico preventivo");
  return `Prioridad media | Áreas sugeridas: ${tags.join(", ")}.`;
}

async function sendEmail({ to, subject, text }) {
  let status = "SIMULATED_LOG";
  let detail = "SMTP no configurado; registrado en bitácora local.";

  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    try {
      const transporter = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || 587),
        secure: process.env.SMTP_SECURE === "true",
        auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      });
      await transporter.sendMail({
        from: process.env.SMTP_FROM || process.env.SMTP_USER,
        to,
        subject,
        text
      });
      status = "SENT_SMTP";
      detail = "Correo enviado realmente vía SMTP.";
    } catch (err) {
      status = "SMTP_ERROR";
      detail = err.message;
    }
  }

  const db = readDb();
  const log = {
    id: Date.now() + Math.random(),
    to,
    subject,
    status,
    detail,
    created_at: new Date().toISOString()
  };
  db.email_logs.unshift(log);
  writeDb(db);
  return log;
}

app.get("/api/state", (req, res) => {
  res.json(readDb());
});

app.post("/api/appointments", async (req, res) => {
  const { customer_name, customer_email, vehicle_plate, symptoms } = req.body;
  if (!customer_name || !customer_email || !vehicle_plate || !symptoms) {
    return res.status(400).json({ error: "Todos los campos de la cita son obligatorios." });
  }
  const db = readDb();
  const code = "TM-CITA-" + Math.floor(1000 + Math.random() * 9000);
  const summary = await generateSummary(symptoms);
  const appt = {
    id: Date.now(),
    code,
    customer_name,
    customer_email,
    vehicle_plate: vehicle_plate.toUpperCase(),
    symptoms,
    ai_summary: summary,
    created_at: new Date().toISOString()
  };
  db.appointments.unshift(appt);
  writeDb(db);

  const ownerEmail = process.env.VERIFY_EMAIL || process.env.SMTP_USER || customer_email;
  const emailLog = await sendEmail({
    to: ownerEmail,
    subject: `Confirmación de diagnóstico ${code} — TallerMecánico 360`,
    text: `Propietario: ${customer_name} (${customer_email}), Vehículo: ${appt.vehicle_plate}. Cita ${code}. Resumen: ${summary}`
  });

  res.status(201).json({ appointment: appt, emailLog });
});

app.post("/api/checkout", async (req, res) => {
  const { customer_name, customer_email, vehicle_plate, notes, items, payment_method, card_last4 } = req.body;
  if (!customer_name || !customer_email || !Array.isArray(items) || !items.length) {
    return res.status(400).json({ error: "Completa tus datos y selecciona al menos un repuesto." });
  }

  const db = readDb();
  let total = 0;
  const detailedItems = [];

  for (const item of items) {
    const part = db.parts.find((p) => p.id === item.partId);
    const qty = Number(item.qty || 1);
    if (!part || part.stock < qty) {
      return res.status(400).json({ error: `Stock insuficiente para ${part ? part.name : "repuesto"}.` });
    }
    part.stock -= qty;
    const subtotal = Number((part.price * qty).toFixed(2));
    total += subtotal;
    detailedItems.push({ sku: part.sku, name: part.name, qty, subtotal });
  }

  total = Number(total.toFixed(2));
  const folio = "TM-ORD-" + Math.floor(10000 + Math.random() * 90000);
  const reference = "SBX-" + Date.now().toString().slice(-8);

  const order = {
    id: Date.now(),
    folio,
    customer_name,
    customer_email,
    vehicle_plate: (vehicle_plate || "").toUpperCase(),
    notes: notes || "",
    items: detailedItems,
    total,
    status: "PAID_SANDBOX",
    created_at: new Date().toISOString()
  };

  const payment = {
    id: Date.now() + 1,
    order_folio: folio,
    provider: payment_method || "SANDBOX_CARD",
    reference_code: reference,
    card_last4: (card_last4 || "4242").slice(-4),
    amount: total,
    status: "APPROVED",
    created_at: new Date().toISOString()
  };

  db.orders.unshift(order);
  db.payments.unshift(payment);
  writeDb(db);

  const ownerEmail = process.env.VERIFY_EMAIL || process.env.SMTP_USER;
  const emailText = [
    `Orden: ${folio}`,
    `Cliente ingresado: ${customer_name} (${customer_email})`,
    `Vehículo: ${order.vehicle_plate || "No especificado"}`,
    `Repuestos a llevar: ${detailedItems.map((i) => `${i.name} x${i.qty} ($${i.subtotal.toFixed(2)})`).join(", ")}`,
    `Observaciones: ${order.notes || "Ninguna"}`,
    `Total pagado (sandbox): $${total.toFixed(2)}`,
    `Referencia: ${reference}`
  ].join("\n");

  const emailLog = ownerEmail
    ? await sendEmail({
        to: ownerEmail,
        subject: `[COMPRA] ${folio} — $${total.toFixed(2)}`,
        text: emailText
      })
    : {
        status: "NO_OWNER_EMAIL",
        to: null,
        detail: "Configura VERIFY_EMAIL o SMTP_USER en .env"
      };

  res.status(201).json({ order, payment, emailLog });
});

app.listen(PORT, () => {
  console.log(`TallerMecánico 360 corriendo en http://localhost:${PORT}`);
});
