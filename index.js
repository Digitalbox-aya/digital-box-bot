const TelegramBot = require("node-telegram-bot-api");

const token = process.env.BOT_TOKEN;
const adminId = String(process.env.ADMIN_ID || "9024916061");

if (!token) {
  console.error("Missing BOT_TOKEN");
  process.exit(1);
}

const bot = new TelegramBot(token, { polling: true });

let products = [
  { id: "muse-ai", name: "Muse AI", price: "5,400 Ks" },
  { id: "canva", name: "Canva", price: "5,500 Ks" },
  { id: "capcut", name: "CapCut", price: "32,000 Ks" },
  { id: "chatgpt", name: "ChatGPT", price: "44,000 Ks" },
];
const gameItems = [
  { id: "mlbb", name: "Mobile Legends", price: "စျေးညှိ/ရွေးရန်" },
  { id: "pubg", name: "PUBG", price: "စျေးညှိ/ရွေးရန်" },
];

function categoryMenuKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: [
        [{ text: "Digital product", callback_data: "cat_digital" }],
        [{ text: "Ingame item", callback_data: "cat_game" }],
      ],
    },
  };
}

function itemListKeyboard(items, backData = "back_categories") {
  const rows = items.map((p) => [
    { text: `${p.name} - ${p.price}`, callback_data: `buy_${p.id}` },
  ]);
  rows.push([{ text: "⬅️ Back", callback_data: backData }]);
  return { reply_markup: { inline_keyboard: rows } };
}


const pendingOrders = new Map();

function mainMenuKeyboard() {
  return {
    reply_markup: {
      inline_keyboard: products.map((p) => [
        { text: `${p.name} - ${p.price}`, callback_data: `buy:${p.id}` }
      ])
    }
  };
}

bot.onText(/\/start/, (msg) => {
  bot.sendMessage(
    msg.chat.id,
    "Digital Box မှ ကြိုဆိုပါတယ်။ ဝယ်ယူလိုသော ဝန်ဆောင်မှုကို ရွေးချယ်ပါ။",
    mainMenuKeyboard()
  );
});

bot.onText(/\/products/, (msg) => {
  const list = products.map((p) => `• ${p.name} (${p.id}): ${p.price}`).join("\n");
  bot.sendMessage(msg.chat.id, `လက်ရှိ စာရင်း:\n${list}`);
});

bot.onText(/\/setprice\s+(\S+)\s+(.+)/, (msg, match) => {
  if (String(msg.from.id) !== adminId) {
    return bot.sendMessage(msg.chat.id, "Admin သာ အသုံးပြုနိုင်ပါသည်။");
  }
  const id = match[1].toLowerCase();
  const newPrice = match[2].trim();
  const item = products.find((p) => p.id === id);
  if (!item) {
    return bot.sendMessage(msg.chat.id, `Product ID "${id}" မတွေ့ပါ။`);
  }
  item.price = newPrice;
  bot.sendMessage(msg.chat.id, `${item.name} ဈေးနှုန်းကို ${newPrice} သို့ ပြောင်းလဲပြီးပါပြီ။`);
});

bot.on("callback_query", async (query) => {
  const chatId = query.message.chat.id;
  const userId = String(query.from.id);
  const data = query.data || "";

  if (data.startsWith("buy:")) {
    const id = data.split(":")[1];
    const item = products.find((p) => p.id === id);
    if (!item) return;

    pendingOrders.set(userId, item);
    await bot.answerCallbackQuery(query.id);
    await bot.sendMessage(
      chatId,
      `${item.name} (${item.price}) အတွက် ငွေလွှဲပြေစာ (screenshot / photo) ကို ပို့ပေးပါ။`
    );
  } else if (data.startsWith("approve:") || data.startsWith("reject:")) {
    if (userId !== adminId) {
      return bot.answerCallbackQuery(query.id, { text: "Admin only" });
    }
    const [action, targetUserId, productId] = data.split(":");
    const item = products.find((p) => p.id === productId);
    const statusText = action === "approve" ? "အတည်ပြုပြီးပါပြီ ✅" : "ပယ်ချလိုက်ပါသည် ❌";

    await bot.answerCallbackQuery(query.id, { text: statusText });
    await bot.sendMessage(
      targetUserId,
      `သင့် ${item ? item.name : productId} မှာယူမှုကို ${statusText}`
    );
    await bot.editMessageReplyMarkup(
      { inline_keyboard: [] },
      { chat_id: query.message.chat.id, message_id: query.message.message_id }
    );
  }
});

bot.on("photo", async (msg) => {
  const userId = String(msg.from.id);
  const item = pendingOrders.get(userId);
  if (!item) return;

  const photo = msg.photo[msg.photo.length - 1];
  pendingOrders.delete(userId);

  await bot.sendMessage(
    msg.chat.id,
    "ပြေစာကို လက်ခံရရှိပါပြီ။ Admin မှ စစ်ဆေးနေပါသည်။"
  );

  await bot.sendPhoto(adminId, photo.file_id, {
    caption: `မှာယူမှုအသစ်\nUser ID: ${userId}\nProduct: ${item.name} (${item.price})`,
    reply_markup: {
      inline_keyboard: [
        [
          { text: "Approve", callback_data: `approve:${userId}:${item.id}` },
          { text: "Reject", callback_data: `reject:${userId}:${item.id}` }
        ]
      ]
    }
  });
});

console.log("Digital Box bot running with polling...");
