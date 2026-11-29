// Демо на главной. Все данные выдуманные и лежат прямо в этом файле.

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const delay = ms => (reduceMotion ? 0 : ms);
const rub = n => n.toLocaleString("ru-RU") + " ₽";

function chip(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "chip";
  button.textContent = label;
  button.setAttribute("aria-pressed", "false");
  button.addEventListener("click", onClick);
  return button;
}

function pressOnly(group, active) {
  group.querySelectorAll(".chip").forEach(b => b.setAttribute("aria-pressed", String(b === active)));
}

/* Поиск по базе знаний */

// Ответ ссылается на найденные фрагменты сносками, каждый можно открыть. Фрагменты с низкой
// релевантностью система находит, но в ответ не берёт.
const ragData = [
  {
    question: "Как оформить возврат товара от клиента?",
    answer: "Создайте обращение с типом «Возврат» в карточке клиента и приложите фото товара<sup>1</sup>. Деньги возвращают в течение 10 дней<sup>2</sup>.",
    sources: [
      { title: "Инструкция отдела продаж, «Возвраты»", score: 0.88, text: "Менеджер <mark>создаёт обращение с типом «Возврат» в карточке клиента</mark> и <mark>прикладывает фотографии товара</mark>." },
      { title: "Договор-оферта, раздел 7", score: 0.71, text: "Продавец <mark>возвращает деньги в течение 10 дней</mark> после получения товара." },
      { title: "Регламент склада, приёмка", score: 0.52 }
    ]
  },
  {
    question: "Когда клиенту отправляют акт сверки?",
    answer: "До 10 числа следующего месяца<sup>1</sup>. Отправляет бухгалтер через ЭДО, бумажный экземпляр готовят по запросу<sup>2</sup>.",
    sources: [
      { title: "Учётная политика, п. 6.3", score: 0.9, text: "Акт сверки направляют контрагенту <mark>до 10 числа месяца, следующего за отчётным</mark>." },
      { title: "Регламент ЭДО, п. 2.1", score: 0.76, text: "Документы контрагентам <mark>отправляет бухгалтер через ЭДО</mark>. <mark>Бумажный экземпляр готовят по запросу</mark>." },
      { title: "Шаблоны писем", score: 0.44 }
    ]
  },
  {
    question: "Кто утверждает скидку больше 15%?",
    answer: "Скидку от 15% до 25% утверждает руководитель отдела продаж, больше 25% — коммерческий директор<sup>1</sup>.",
    sources: [
      { title: "Положение о ценообразовании, п. 3.1", score: 0.94, text: "Скидки до 15% менеджер предоставляет самостоятельно. <mark>Скидки от 15% до 25% утверждает руководитель отдела продаж</mark>, <mark>свыше 25% — коммерческий директор</mark>." },
      { title: "Протокол совещания от 03.09", score: 0.49 }
    ]
  }
];

function initRag() {
  const group = document.querySelector("[data-rag-questions]");
  const result = document.querySelector("[data-rag-result]");
  if (!group || !result) return;
  let timer;

  const show = item => {
    const rows = item.sources.map((s, i) => {
      const inner = `<span class="src-n">${s.text ? i + 1 : "—"}</span><span>${s.title}</span><span class="src-score">${Math.round(s.score * 100)}%</span>`;
      return s.text
        ? `<li><button type="button" data-src="${i}" aria-pressed="${i === 0}">${inner}</button></li>`
        : `<li class="is-unused">${inner}</li>`;
    }).join("");
    result.innerHTML = `
      <p class="rag-answer">${item.answer}</p>
      <p class="demo-label rag-gap">Что нашлось и насколько подходит к вопросу</p>
      <ol class="rag-sources">${rows}</ol>
      <p class="rag-fragment" data-fragment>${item.sources[0].text}</p>`;
    const buttons = result.querySelectorAll("[data-src]");
    buttons.forEach(b => b.addEventListener("click", () => {
      buttons.forEach(x => x.setAttribute("aria-pressed", String(x === b)));
      result.querySelector("[data-fragment]").innerHTML = item.sources[b.dataset.src].text;
    }));
  };

  ragData.forEach((item, i) => {
    const button = chip(item.question, () => {
      pressOnly(group, button);
      clearTimeout(timer);
      result.innerHTML = `<p class="rag-searching">Ищу в базе знаний…</p>`;
      timer = setTimeout(() => show(item), delay(450));
    });
    group.append(button);
    if (i === 0) {
      button.setAttribute("aria-pressed", "true");
      show(item);
    }
  });
}

/* Вкладки демо Техностара */

function initTechnostarTabs() {
  const tabs = document.querySelectorAll("[data-ts-tab]");
  const panels = document.querySelectorAll("[data-ts-panel]");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      tabs.forEach(t => t.setAttribute("aria-pressed", String(t === tab)));
      panels.forEach(p => (p.hidden = p.dataset.tsPanel !== tab.dataset.tsTab));
    });
  });
}

/* Распознавание документа */

const ocrFields = [
  { zone: "type", label: "Тип документа", value: "Счёт на оплату", conf: 0.99 },
  { zone: "number", label: "Номер", value: "1847", conf: 0.98 },
  { zone: "date", label: "Дата", value: "12.11.2026", conf: 0.97 },
  { zone: "supplier", label: "Поставщик", value: "ООО «Северный склад»", conf: 0.95 },
  { zone: "inn", label: "ИНН", value: "7700000001", conf: 0.98 },
  { zone: "sum", label: "Сумма", value: "184 320,00 ₽", conf: 0.71 }
];
const OCR_THRESHOLD = 0.9;

function initOcr() {
  const doc = document.querySelector("[data-ocr-doc]");
  const card = document.querySelector("[data-ocr-card]");
  if (!doc || !card) return;
  const zones = doc.querySelectorAll("[data-zone]");
  let timer;

  // Карточка держит фокус, пока внутри неё меняется содержимое.
  card.tabIndex = -1;

  const start = event => {
    zones.forEach(z => z.classList.remove("zone-ok", "zone-check"));
    card.innerHTML = `
      <p class="ocr-card-title">Карточка в CRM</p>
      <p class="muted">Поля пока пустые</p>
      <button type="button" class="screen-btn">Распознать документ</button>`;
    card.querySelector("button").addEventListener("click", recognize);
    if (event) card.querySelector("button").focus({ preventScroll: true });
  };

  const recognize = () => {
    card.focus({ preventScroll: true });
    card.innerHTML = `<p class="ocr-card-title">Карточка в CRM</p><p class="rag-searching">Распознаю…</p>`;
    clearTimeout(timer);
    timer = setTimeout(fill, delay(700));
  };

  const fill = () => {
    zones.forEach(z => {
      const f = ocrFields.find(x => x.zone === z.dataset.zone);
      z.classList.add(f.conf >= OCR_THRESHOLD ? "zone-ok" : "zone-check");
    });
    const rows = ocrFields.map(f => {
      const low = f.conf < OCR_THRESHOLD;
      const value = low
        ? `<input class="ocr-input" value="${f.value}" aria-label="${f.label}, проверьте значение">`
        : `<span>${f.value}</span>`;
      return `<div class="ocr-row${low ? " is-low" : ""}"><dt>${f.label}</dt><dd>${value}<span class="ocr-conf">${Math.round(f.conf * 100)}%${low ? ", проверьте" : ""}</span></dd></div>`;
    }).join("");
    card.innerHTML = `
      <p class="ocr-card-title">Карточка в CRM</p>
      <dl class="ocr-fields">${rows}</dl>
      <p class="field-error" id="ocr-error" role="alert"></p>
      <button type="button" class="screen-btn">Подтвердить и сохранить</button>`;
    const input = card.querySelector(".ocr-input");
    input.setAttribute("aria-describedby", "ocr-error");
    input.addEventListener("input", () => showError(""));
    card.querySelector("button").addEventListener("click", save);
    if (document.activeElement === card) input.focus({ preventScroll: true });
  };

  const showError = text => {
    card.querySelector("#ocr-error").textContent = text;
    card.querySelector(".ocr-input").setAttribute("aria-invalid", String(Boolean(text)));
  };

  const save = () => {
    const sum = card.querySelector(".ocr-input");
    const value = sum.value.trim();
    const amount = /^\d[\d\s]*([.,]\d{1,2})?\s*₽?$/.test(value)
      ? Number(value.replace(/[\s₽]/g, "").replace(",", "."))
      : 0;
    if (!amount) {
      showError("Введите сумму больше нуля, например 184 320,00.");
      sum.focus();
      return;
    }
    doc.querySelector('[data-zone="sum"]').classList.replace("zone-check", "zone-ok");
    card.innerHTML = `
      <p class="ocr-card-title">Карточка в CRM</p>
      <p>Счёт № 1847 сохранён в карточке поставщика.</p>
      <p class="muted">Сумма <span data-sum></span> подтверждена сотрудником.</p>
      <button type="button" class="screen-btn secondary">Начать заново</button>`;
    card.querySelector("[data-sum]").textContent = amount.toLocaleString("ru-RU", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + " ₽";
    card.querySelector("button").addEventListener("click", start);
    card.querySelector("button").focus({ preventScroll: true });
  };

  start();
}

/* Терминал */

const flights = [
  { query: "Рейс в Сочи", code: "DP 412", route: "Москва — Сочи", time: "14:35", terminal: "B", gate: "12", boarding: "13:55", seat: "14C" },
  { query: "Когда вылет DP 6520?", code: "DP 6520", route: "Москва — Калининград", time: "15:20", terminal: "B", gate: "18", boarding: "14:40", seat: "21A" },
  { query: "Где регистрация на Казань?", code: "DP 228", route: "Москва — Казань", time: "16:05", terminal: "B", gate: "7", boarding: "15:25", seat: "9F" }
];

function initTerminal() {
  const group = document.querySelector("[data-term-queries]");
  const main = document.querySelector("[data-term-main]");
  const round = document.querySelector("[data-term-round]");
  if (!group || !main || !round) return;
  const roundBox = round.parentElement;
  const logList = document.querySelector("[data-term-log]");
  let timer;
  let clock = 14 * 3600 + 2 * 60 + 5;

  const log = (kind, text) => {
    if (!logList) return;
    clock += 2 + Math.floor(Math.random() * 6);
    const t = [Math.floor(clock / 3600), Math.floor(clock / 60) % 60, clock % 60].map(n => String(n).padStart(2, "0")).join(":");
    const li = document.createElement("li");
    li.className = `k-${kind}`;
    li.innerHTML = `<time>${t}</time><span>${text}</span>`;
    logList.append(li);
    while (logList.children.length > 4) logList.firstElementChild.remove();
  };

  const setRound = (text, active) => {
    round.textContent = text;
    roundBox.classList.toggle("is-active", active);
  };

  const idle = () => {
    pressOnly(group, null);
    setRound("Здравствуйте! Скажите, куда летите", false);
    main.innerHTML = `
      <h4>Куда летите?</h4>
      <p class="muted">Назовите город или номер рейса</p>
      <div class="flight-rows">
        ${flights.map(f => `<span>${f.time}</span><b>${f.route.replace("Москва — ", "")}, ${f.code.replace(" ", " ")}</b>`).join("")}
      </div>`;
  };

  // После нажатия кнопка заменяется следующей, поэтому фокус переносим вручную.
  const focusAction = () => main.querySelector("button").focus({ preventScroll: true });

  const flightCard = f => `
    <div class="flight">
      <div class="flight-top"><span>${f.code}</span><span>${f.time}</span></div>
      <p class="flight-route">${f.route}</p>
      <div class="flight-rows">
        <span>Терминал</span><b>${f.terminal}</b>
        <span>Выход</span><b>${f.gate}</b>
        <span>Статус</span><b class="status-open">Регистрация открыта</b>
      </div>
    </div>`;

  const done = f => {
    setRound("Хорошего полёта!", true);
    main.innerHTML = `
      <h4>Посадочный талон готов</h4>
      ${flightCard(f).replace("Регистрация открыта", "Вы зарегистрированы")}
      <div class="flight-rows"><span>Место</span><b>${f.seat}</b><span>Посадка</span><b>в ${f.boarding}</b></div>
      <button type="button" class="screen-btn secondary">Начать заново</button>`;
    log("api", `регистрация: посадочный талон ${f.code}, место ${f.seat}`);
    main.querySelector("button").addEventListener("click", () => {
      log("app", "сессия завершена, экран сброшен");
      idle();
      group.querySelector("button").focus({ preventScroll: true });
    });
    focusAction();
  };

  const checkin = f => {
    setRound(`Регистрация на рейс ${f.code}`, true);
    main.innerHTML = `
      <h4>Регистрация на ${f.code}</h4>
      <p class="muted">В демо номер бронирования уже заполнен</p>
      <p class="fake-input" aria-label="Номер бронирования">R7K2M9</p>
      <button type="button" class="screen-btn">Продолжить</button>`;
    log("app", `открыта регистрация на ${f.code}`);
    main.querySelector("button").addEventListener("click", () => done(f));
    focusAction();
  };

  const found = f => {
    setRound(`«${f.query}»`, true);
    main.innerHTML = `
      <h4>Нашёл рейс</h4>
      ${flightCard(f)}
      <button type="button" class="screen-btn">Пройти регистрацию</button>`;
    log("api", `расписание: ${f.code} ${f.route}, выход ${f.gate}`);
    main.querySelector("button").addEventListener("click", () => checkin(f));
  };

  flights.forEach(f => {
    const button = chip(`«${f.query}»`, () => {
      pressOnly(group, button);
      clearTimeout(timer);
      setRound("Слушаю…", true);
      main.innerHTML = `<p class="muted">Распознаю речь…</p>`;
      log("user", `голос: «${f.query}»`);
      timer = setTimeout(() => found(f), delay(600));
    });
    group.append(button);
  });

  idle();
  log("app", "терминал запущен, экраны на связи");
}

/* Схема зала */

const categories = {
  vip: { name: "VIP", price: 3000 },
  std: { name: "Партер", price: 1500 },
  off: { name: "Не продаётся", price: 0 }
};
const cycle = { std: "vip", vip: "off", off: "std" };

function initHall() {
  const root = document.querySelector("[data-hall]");
  const legend = document.querySelector("[data-hall-legend]");
  const summary = document.querySelector("[data-hall-summary]");
  const hint = document.querySelector("[data-hall-hint]");
  const modeButtons = document.querySelectorAll("[data-hall-mode]");
  if (!root || !legend || !summary) return;

  const rows = 6;
  const perRow = 10;
  const sold = new Set(["1-4", "1-5", "2-6", "3-3", "3-4", "4-7", "5-2", "5-8", "6-5"]);
  const seats = new Map();
  for (let r = 1; r <= rows; r++) {
    for (let s = 1; s <= perRow; s++) {
      let cat = r <= 2 ? "vip" : "std";
      if (r === rows && (s === 1 || s === perRow)) cat = "off";
      seats.set(`${r}-${s}`, { row: r, seat: s, cat, sold: sold.has(`${r}-${s}`), picked: false });
    }
  }
  let mode = "buyer";

  const stage = document.createElement("p");
  stage.className = "stage";
  stage.textContent = "Сцена";
  root.append(stage);

  const buttons = new Map();
  for (let r = 1; r <= rows; r++) {
    const rowEl = document.createElement("div");
    rowEl.className = "seat-row";
    const num = document.createElement("span");
    num.className = "row-num";
    num.textContent = r;
    num.setAttribute("aria-hidden", "true");
    rowEl.append(num);
    for (let s = 1; s <= perRow; s++) {
      if (s === perRow / 2 + 1) {
        const aisle = document.createElement("span");
        aisle.className = "aisle";
        rowEl.append(aisle);
      }
      const key = `${r}-${s}`;
      const b = document.createElement("button");
      b.type = "button";
      b.className = "seat";
      b.addEventListener("click", () => onSeat(key));
      buttons.set(key, b);
      rowEl.append(b);
    }
    root.append(rowEl);
  }

  function onSeat(key) {
    const seat = seats.get(key);
    if (seat.sold) return;
    if (mode === "buyer") {
      if (seat.cat === "off") return;
      seat.picked = !seat.picked;
    } else {
      seat.cat = cycle[seat.cat];
      if (seat.cat === "off") seat.picked = false;
    }
    render();
  }

  function render() {
    seats.forEach((seat, key) => {
      const b = buttons.get(key);
      const cat = categories[seat.cat];
      b.className = `seat cat-${seat.cat}` + (seat.sold ? " is-sold" : "");
      b.textContent = seat.picked && mode === "buyer" ? seat.seat : "";
      const hiddenForBuyer = mode === "buyer" && seat.cat === "off";
      b.style.visibility = hiddenForBuyer ? "hidden" : "";
      b.disabled = seat.sold || hiddenForBuyer;
      let label = `Ряд ${seat.row}, место ${seat.seat}, ${cat.name}`;
      if (seat.sold) label += ", занято";
      else if (seat.cat !== "off") label += `, ${rub(cat.price)}`;
      b.setAttribute("aria-label", label);
      if (mode === "buyer" && !b.disabled) b.setAttribute("aria-pressed", String(seat.picked));
      else b.removeAttribute("aria-pressed");
    });

    const shown = mode === "buyer" ? ["vip", "std"] : ["vip", "std", "off"];
    legend.innerHTML = shown
      .map(c => `<li><span class="seat cat-${c}" aria-hidden="true"></span>${categories[c].name}${categories[c].price ? ", " + rub(categories[c].price) : ""}</li>`)
      .join("") + `<li><span class="seat is-sold" aria-hidden="true"></span>Занято</li>`;

    const list = [...seats.values()];
    if (mode === "buyer") {
      const picked = list.filter(s => s.picked);
      if (!picked.length) {
        summary.innerHTML = `<span class="muted">Места не выбраны</span>`;
        return;
      }
      const byRow = {};
      picked.forEach(s => (byRow[s.row] ||= []).push(s.seat));
      const text = Object.entries(byRow).map(([r, ss]) => `Ряд ${r}: ${ss.join(", ")}`).join("; ");
      const total = picked.reduce((sum, s) => sum + categories[s.cat].price, 0);
      summary.innerHTML = `<span>${text}</span><strong>${rub(total)}</strong>`;
    } else {
      const count = c => list.filter(s => s.cat === c).length;
      const revenue = list.filter(s => !s.sold).reduce((sum, s) => sum + categories[s.cat].price, 0);
      summary.innerHTML = `<span class="muted">VIP ${count("vip")}, Партер ${count("std")}, Не продаётся ${count("off")}</span><span>Осталось продать на <strong>${rub(revenue)}</strong></span>`;
    }
  }

  modeButtons.forEach(btn => {
    btn.addEventListener("click", () => {
      mode = btn.dataset.hallMode;
      modeButtons.forEach(b => b.setAttribute("aria-pressed", String(b === btn)));
      hint.textContent = mode === "buyer"
        ? "Выберите места. Занятые отмечены крестиком."
        : "Нажимайте на места, чтобы менять категорию: Партер → VIP → не продаётся.";
      render();
    });
  });

  render();
}

/* Оптимизатор карьера */

const cadObjects = [
  { id: "north", name: "Борт северный", params: [["Угол откоса, °", 42], ["Высота уступа, м", 15], ["Ширина бермы, м", 8]] },
  { id: "south", name: "Борт южный", params: [["Угол откоса, °", 38], ["Высота уступа, м", 12], ["Ширина бермы, м", 10]] },
  { id: "dump", name: "Отвал № 2", params: [["Угол откоса, °", 33], ["Высота яруса, м", 20], ["Ширина бермы, м", 12]] }
];

function initCad() {
  const tree = document.querySelector("[data-cad-tree]");
  const table = document.querySelector("[data-cad-table]");
  const title = document.querySelector("[data-cad-title]");
  const run = document.querySelector("[data-cad-run]");
  const log = document.querySelector("[data-cad-log]");
  if (!tree || !table || !run || !log) return;
  let current = cadObjects[0];
  let timers = [];

  const renderTable = () => {
    title.textContent = `Параметры: ${current.name}`;
    table.innerHTML = current.params.map(([label, value], i) => `
      <tr><th scope="row"><label for="cad-p-${i}">${label}</label></th>
      <td><input id="cad-p-${i}" type="number" inputmode="decimal" value="${value}" data-i="${i}"></td></tr>`).join("");
  };

  table.addEventListener("input", e => {
    const i = Number(e.target.dataset.i);
    current.params[i][1] = e.target.value;
    e.target.removeAttribute("aria-invalid");
    e.target.removeAttribute("aria-describedby");
  });

  cadObjects.forEach(obj => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.className = "cad-node";
    b.textContent = obj.name;
    b.setAttribute("aria-pressed", String(obj === current));
    b.addEventListener("click", () => {
      current = obj;
      tree.querySelectorAll(".cad-node").forEach(n => n.setAttribute("aria-pressed", String(n === b)));
      renderTable();
    });
    li.append(b);
    tree.append(li);
  });

  log.id = "cad-log";
  run.addEventListener("click", () => {
    // Отменяем прошлый расчёт до проверки, чтобы он не затёр сообщение об ошибке.
    timers.forEach(clearTimeout);
    timers = [];
    const empty = [...table.querySelectorAll("input")].find(input => input.value === "" || Number(input.value) <= 0);
    if (empty) {
      log.textContent = "Укажите все параметры: значения должны быть больше нуля.";
      log.className = "cad-log is-error";
      empty.setAttribute("aria-invalid", "true");
      empty.setAttribute("aria-describedby", "cad-log");
      empty.focus();
      return;
    }
    // Имя фиксируем при запуске: пока идёт расчёт, можно выбрать другой объект.
    const { name } = current;
    log.className = "cad-log";
    log.textContent = `Параметры «${name}» отправлены в CAD…`;
    timers = [
      setTimeout(() => { log.textContent = "Расчёт идёт на сервере…"; }, delay(600)),
      setTimeout(() => {
        log.className = "cad-log is-done";
        log.textContent = `Готово: контур «${name}» пересчитан, уведомление пришло по сокету.`;
      }, delay(1500))
    ];
  });

  renderTable();
}

/* Копирование контакта */

function initCopy() {
  document.querySelectorAll("[data-copy]").forEach(b => {
    let timer;
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(b.dataset.copy);
        b.textContent = "Скопировано";
      } catch {
        b.textContent = b.dataset.copy;
      }
      clearTimeout(timer);
      timer = setTimeout(() => (b.textContent = "Скопировать"), 2000);
    });
  });
}

/* Просмотр снимков */

function initShots() {
  const box = document.getElementById("shot-box");
  const links = [...document.querySelectorAll("[data-shot]")];
  if (!box || !links.length || !box.showModal) return;
  const img = box.querySelector("img"), text = box.querySelector("p");
  let at = 0;
  const show = n => {
    at = (n + links.length) % links.length;
    img.src = links[at].href;
    img.alt = links[at].querySelector("img").alt;
    text.textContent = `${links[at].querySelector("span").textContent}, ${at + 1} из ${links.length}`;
  };
  links.forEach((a, n) => a.addEventListener("click", e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault(); show(n); box.showModal();
  }));
  box.addEventListener("click", e => {
    if (e.target.dataset.step) show(at + Number(e.target.dataset.step));
    else if (e.target === box || "close" in e.target.dataset) box.close();
  });
  box.addEventListener("keydown", e => {
    if (e.key === "ArrowRight") show(at + 1);
    if (e.key === "ArrowLeft") show(at - 1);
  });
  box.addEventListener("close", () => links[at].focus({ preventScroll: true }));
}

initShots();
initTechnostarTabs();
initRag();
initOcr();
initTerminal();
initHall();
initCad();
initCopy();
