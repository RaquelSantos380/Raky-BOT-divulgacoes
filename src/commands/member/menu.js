import path from "node:path";
import { ASSETS_DIR } from "../../config.js";
import { menuMessage } from "../../menu.js";

export default {
    name: "menu",
    description: "Mostra o menu principal do bot com imagem",
    commands: ["menu", "m", "ajuda", "help"],
    usage: "/menu",

    handle: async ({ sendImageFromFile, remoteJid }) => {
        const menuImage = path.join(ASSETS_DIR, "images", "takeshi-bot.png");
        await sendImageFromFile(menuImage, menuMessage(remoteJid));
    }
};
