import { createServer } from "node:http";

const SUPABASE_URL = "https://tbwqkfdfzldozdrjdylo.supabase.co";
const SUPABASE_KEY = "sb_publishable_G4nt7JtRl2n1RzLUwZhA8w_2nqnyX6b";
const CHANNEL_INVITE = "0029VbCvyQtBFLgUMOEtKa36";
const RESERVED_VARIATIONS = new Set(["P", "G", "B", "V", "C", "S"]);

async function supabase(path, token, options = {}) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...options,
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`Supabase ${response.status}: ${body.slice(0, 300)}`);
  return body ? JSON.parse(body) : [];
}

async function handlePublish(req, res) {
  let reservedPetId = null;
  let messageSent = false;
  let requestToken = null;
  const json = (status, value) => {
    res.writeHead(status, { "Content-Type": "application/json", "Access-Control-Allow-Origin": "https://raquelsantos380.github.io", "Cache-Control": "no-store" });
    res.end(JSON.stringify(value));
  };
  if (req.method === "OPTIONS") {
    res.writeHead(204, { "Access-Control-Allow-Origin": "https://raquelsantos380.github.io", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "POST,OPTIONS" });
    return res.end();
  }
  if (req.method !== "POST" || req.url !== "/api/channel/publish") return json(404, { error: "Not found" });
  try {
    const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
    if (!token) return json(401, { error: "Entre novamente no painel." });
    requestToken = token;
    let raw = "";
    for await (const chunk of req) {
      raw += chunk;
      if (raw.length > 4096) return json(413, { error: "Requisição muito grande." });
    }
    const { petId } = JSON.parse(raw || "{}");
    if (!/^[0-9a-f-]{36}$/i.test(String(petId || ""))) return json(400, { error: "Pet inválido." });

    const authResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` } });
    if (!authResponse.ok) return json(401, { error: "Sua sessão expirou. Entre novamente." });
    const user = await authResponse.json();
    const admins = await supabase(`admin_users?user_id=eq.${encodeURIComponent(user.id)}&select=user_id&limit=1`, token);
    if (!admins.length) return json(403, { error: "Apenas a administradora pode publicar." });

    const pets = await supabase(`pets?id=eq.${encodeURIComponent(petId)}&archived=eq.false&select=id,name,variation,price,image_url,quantity&limit=1`, token);
    const pet = pets[0];
    if (!pet) return json(404, { error: "Esse item não está disponível no inventário." });
    const variation = String(pet.variation || "").trim();
    if (RESERVED_VARIATIONS.has(variation.toUpperCase())) return json(400, { error: "Somente pets podem ser publicados no canal." });
    if (!pet.image_url) return json(400, { error: "Adicione uma foto ao pet antes de publicar." });

    const inserted = await supabase("whatsapp_channel_publications?on_conflict=pet_id", token, {
      method: "POST",
      headers: { Prefer: "resolution=ignore-duplicates,return=representation" },
      body: JSON.stringify({ pet_id: pet.id, status: "publishing", created_by: user.id }),
    });
    if (!inserted.length) return json(409, { error: "Este pet já foi publicado ou está com publicação em andamento." });
    reservedPetId = pet.id;

    const socket = global.whatsappSocket;
    if (!socket || !socket.user) {
      await supabase(`whatsapp_channel_publications?pet_id=eq.${encodeURIComponent(pet.id)}`, token, { method: "DELETE" });
      return json(503, { error: "O WhatsApp ainda está conectando. Tente novamente em instantes." });
    }

    const channel = await socket.newsletterMetadata("invite", CHANNEL_INVITE);
    const title = variation && variation.toLowerCase() !== "normal" ? `${pet.name} ${variation}` : pet.name;
    const caption = `💰 Valor: R$ ${Number(pet.price).toFixed(2).replace(".", ",")}\n🐾 Pet: ${pet.name}${variation && variation.toLowerCase() !== "normal" ? `\n✨ Variação: ${variation}` : ""}`;
    const message = await socket.sendMessage(channel.id, { image: { url: pet.image_url }, caption: `🐾 ${title}\n\n${caption}` });
    messageSent = true;
    await supabase(`whatsapp_channel_publications?pet_id=eq.${encodeURIComponent(pet.id)}`, token, {
      method: "PATCH",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ status: "posted", message_id: message?.key?.id || null, posted_at: new Date().toISOString() }),
    });
    return json(200, { ok: true, message: "Pet publicado no canal!" });
  } catch (error) {
    if (reservedPetId && requestToken && !messageSent) {
      try { await supabase(`whatsapp_channel_publications?pet_id=eq.${encodeURIComponent(reservedPetId)}`, requestToken, { method: "DELETE" }); } catch {}
    }
    console.error("[CHANNEL PUBLISH]", error.message);
    return json(500, { error: "Não consegui publicar: " + error.message });
  }
}

export function startChannelPublisher(port = process.env.PORT || 10000) {
  const server = createServer(handlePublish);
  server.listen(port, () => console.log(`[CHANNEL] Endpoint ativo na porta ${port}`));
  return server;
}
