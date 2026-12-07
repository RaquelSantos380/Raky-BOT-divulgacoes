import { menuMessage } from "../../menu.js";

export default {
    name: "menu",
    description: "Mostra o menu principal do bot",
    commands: ["menu", "m", "ajuda", "help"],
    usage: "?menu",

    handle: async ({ sendReply, remoteJid }) => {
        await sendReply(menuMessage(remoteJid));
    }
};
