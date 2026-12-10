import fs from "node:fs";
import path from "node:path";

// A sessão fica somente nos arquivos locais do serviço.
// Não há mais leitura ou gravação no Upstash.

export async function initializeAuthPersistence(folder) {
  await fs.promises.mkdir(folder, { recursive: true });
  console.log("[AUTH STORAGE] Armazenamento externo desativado. Usando sessão local.");
  return false;
}

export async function resetAuthPersistence(folder) {
  await fs.promises.mkdir(folder, { recursive: true });
  const entries = await fs.promises.readdir(folder, { withFileTypes: true });

  for (const entry of entries) {
    if (entry.isFile()) {
      await fs.promises.rm(path.join(folder, entry.name), { force: true });
    }
  }

  console.log("[AUTH STORAGE] Sessão local antiga removida; pronto para novo pareamento.");
}

export async function persistAuthNow() {
  // O Baileys já salva a sessão localmente por meio de saveCreds().
  // Nenhuma cópia externa é enviada.
}
