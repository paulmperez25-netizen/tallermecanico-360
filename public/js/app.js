let state = { parts: [], orders: [], payments: [], appointments: [], email_logs: [] };
let cart = {};

async function loadState() {
  const res = await fetch("/api/state");
  state = await res.json();
  renderParts();
  renderLogs();
}

function renderParts() {
  const el = document.getElementById("parts-list");
  el.innerHTML = state.parts.map(p => `
    <div class="part">
      <div>
        <img class="part-img" src="${p.image || "/images/pastillas.svg"}" alt="${p.name}" />
        <div class="part-title">${p.name}</div>
        <div class="part-meta">$${Number(p.price).toFixed(2)} · Stock: ${p.stock} · ${p.category}</div>
      </div>
      <button class="secondary" onclick="addToCart(${p.id})" ${p.stock < 1 ? "disabled" : ""}>Agregar</button>
    </div>
  `).join("");
  renderCartSummary();
}

function addToCart(id) {
  const part = state.parts.find(x => x.id === Number(id));
  if (!part) return;
  const current = cart[id] || 0;
  if (current >= part.stock) return alert("No hay más stock disponible para este repuesto.");
  cart[id] = current + 1;
  renderCartSummary();
}

function renderCartSummary() {
  const entries = Object.entries(cart).map(([id, qty]) => {
    const p = state.parts.find(x => x.id === Number(id));
    if (!p) return null;
    const subtotal = p.price * qty;
    return { name: p.name, qty, subtotal };
  }).filter(Boolean);

  const el = document.getElementById("cart-summary");
  if (!entries.length) {
    el.textContent = "Selecciona repuestos del catálogo para ver el detalle de tu compra.";
    return;
  }
  const total = entries.reduce((acc, item) => acc + item.subtotal, 0);
  el.innerHTML = entries.map(i => `• ${i.name} x${i.qty} — $${i.subtotal.toFixed(2)}`).join("<br>") +
    `<br><strong>Total a pagar: $${total.toFixed(2)}</strong>`;
}

function showMsg(id, text) {
  const el = document.getElementById(id);
  el.textContent = text;
  el.style.display = "block";
}

document.getElementById("order-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const items = Object.entries(cart).map(([partId, qty]) => ({ partId: Number(partId), qty }));
  if (!items.length) return alert("Agrega al menos un repuesto del catálogo.");
  const payload = {
    customer_name: document.getElementById("o-name").value,
    customer_email: document.getElementById("o-email").value,
    vehicle_plate: document.getElementById("o-plate").value,
    notes: document.getElementById("o-notes").value,
    card_last4: document.getElementById("o-card").value || "4242",
    payment_method: "SANDBOX_CARD",
    items
  };
  const res = await fetch("/api/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) return alert(data.error || "Error en checkout");
  cart = {};
  showMsg("order-msg", `Orden ${data.order.folio} pagada en sandbox (Ref: ${data.payment.reference_code}). Correo: ${data.emailLog.status} → ${data.emailLog.to || "configura VERIFY_EMAIL"}`);
  loadState();
});

document.getElementById("appt-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const payload = {
    customer_name: document.getElementById("a-name").value,
    customer_email: document.getElementById("a-email").value,
    vehicle_plate: document.getElementById("a-plate").value,
    symptoms: document.getElementById("a-symptoms").value
  };
  const res = await fetch("/api/appointments", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const data = await res.json();
  if (!res.ok) return alert(data.error || "Error al agendar");
  showMsg("appt-msg", `Cita ${data.appointment.code} registrada. Resumen: ${data.appointment.ai_summary}`);
  loadState();
});

function renderLogs() {
  document.getElementById("orders-log").innerHTML = state.orders.slice(0, 12).map(o => {
    const itemsText = Array.isArray(o.items) ? o.items.map(i => `${i.name} x${i.qty}`).join(", ") : "";
    return `<div class="log"><strong>${o.folio}</strong> · $${Number(o.total).toFixed(2)} · ${o.status}<br><small>${o.customer_name} ${o.vehicle_plate ? `(${o.vehicle_plate})` : ""} · ${itemsText}</small></div>`;
  }).join("") || "<small>Sin órdenes aún</small>";

  document.getElementById("email-log").innerHTML = (state.email_logs || []).slice(0, 12).map(m =>
    `<div class="log"><strong>${m.status}</strong> → ${m.to || "sin destino"} (${m.subject})</div>`
  ).join("") || "<small>Sin correos aún</small>";
}

loadState();
