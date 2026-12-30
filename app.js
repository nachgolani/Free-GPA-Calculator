/* ===== 1. Grade scale and weighting presets ===== */
const GRADES = [["A+",4.0],["A",4.0],["A-",3.7],["B+",3.3],["B",3.0],["B-",2.7],
  ["C+",2.3],["C",2.0],["C-",1.7],["D+",1.3],["D",1.0],["D-",0.7],["F",0]];
const PRESETS = {
  common: { honors:0.5, ap:1, ib:1 },
  full:   { honors:1,   ap:1, ib:1 },
  half:   { honors:0.5, ap:0.5, ib:0.5 },
  none:   { honors:0,   ap:0, ib:0 }
};

/* A shortcut for finding an element by its id */
const $ = id => document.getElementById(id);

/* ===== 2. Build the grading scale table ===== */
if ($("scale")) GRADES.forEach(([letter, points]) => {
  const tr = $("scale").insertRow();
  tr.insertCell().textContent = letter;
  tr.insertCell().textContent = points.toFixed(1);
});

/* ===== 3. Add a course row ===== */
function addCourse() {
  const row = $("row").content.firstElementChild.cloneNode(true);
  GRADES.forEach(([letter]) => row.querySelector(".grade").add(new Option(letter, letter)));
  row.querySelector(".remove").addEventListener("click", () => {
    row.remove();
    if (!$("courses").children.length) addCourse(); // always keep one row
    calculate();
  });
  row.querySelector(".type").value = document.body.dataset.type || "regular";
  $("courses").appendChild(row);
}

/* ===== 4. Validation ===== */
/* Turns text into a number. Returns NaN for things like "abc", "-1" or "1e5". */
function toNumber(text) {
  return /^(\d+(\.\d*)?|\.\d+)$/.test(text.trim()) ? Number(text) : NaN;
}

/* Gets the bonus values. Returns null if a custom value is invalid. */
function getBonuses() {
  const system = $("system").value;
  $("custom").hidden = system !== "custom";
  $("customError").textContent = "";
  if (system !== "custom") return PRESETS[system];

  const bonus = {};
  let valid = true;
  for (const [type, id] of [["honors","bHonors"], ["ap","bAP"], ["ib","bIB"]]) {
    const n = toNumber($(id).value);
    const ok = n >= 0 && n <= 2;
    $(id).setAttribute("aria-invalid", !ok);
    if (!ok) valid = false;
    bonus[type] = n;
  }
  if (!valid) $("customError").textContent = "Enter each bonus as a number from 0 to 2.";
  return valid ? bonus : null;
}

/* ===== 5. Calculate and show the results ===== */
/* Rounds to 2 decimals (the tiny extra amount avoids computer rounding errors) */
const round = n => (Math.round((n + 1e-9) * 100) / 100).toFixed(2);

function calculate() {
  const bonus = getBonuses();
  let credits = 0, plain = 0, weighted = 0, skipped = 0;

  for (const row of $("courses").children) {
    const grade = row.querySelector(".grade").value;
    const input = row.querySelector(".cr");
    const text = input.value.trim();
    const n = toNumber(text);
    const creditsOk = n > 0 && n <= 20;
    const started = grade || text || row.querySelector(".title").value.trim();

    let message = "";
    if (text && !creditsOk) message = "Credits must be a number above 0 and no more than 20.";
    else if (started && !grade) message = "Choose a grade to include this course.";
    else if (started && !text) message = "Enter credits to include this course.";

    row.querySelector(".error").textContent = message;
    input.setAttribute("aria-invalid", Boolean(text && !creditsOk));

    if (message) { skipped++; continue; }
    if (!grade) continue; // completely empty row

    const points = GRADES.find(g => g[0] === grade)[1];
    const type = row.querySelector(".type").value;
    let extra = 0;
    if (bonus && type !== "regular" && grade !== "F" &&
        !($("noD").checked && grade.startsWith("D"))) extra = bonus[type];

    credits += n;
    plain += points * n;
    weighted += (points + extra) * n;
  }

  const has = credits > 0;
  $("unweighted").textContent = has ? round(plain / credits) : "–";
  $("weighted").textContent = has && bonus ? round(weighted / credits) : "–";
  $("credits").textContent = Number(credits.toFixed(3));

  /* Show the formula with the user's own numbers */
  let work = "Add a grade and credits to see your numbers here.";
  if (has) {
    const total = Number(credits.toFixed(3));
    work = `Unweighted: ${round(plain)} points ÷ ${total} credits = ${round(plain / credits)}.`;
    if (bonus) work += ` Weighted: ${round(weighted)} points ÷ ${total} credits = ${round(weighted / credits)}.`;
    if (skipped) work += ` Incomplete or invalid courses left out: ${skipped}.`;
  }
  $("work").textContent = work;
}

/* ===== 6. Reset everything ===== */
function reset() {
  $("courses").textContent = "";
  $("system").value = "common";
  $("bHonors").value = "0.5";
  $("bAP").value = "1";
  $("bIB").value = "1";
  $("noD").checked = false;
  for (let i = 0; i < 4; i++) addCourse();
  calculate();
}

/* ===== 7. Connect buttons and update automatically ===== */
if ($("courses")) {
  $("add").addEventListener("click", () => { addCourse(); calculate(); });
  $("reset").addEventListener("click", reset);
  document.addEventListener("input", calculate);
  document.addEventListener("change", calculate);
  reset(); // set up the page when it first loads
}

/* ===== 8. Other calculators ===== */
/* Reads boxes and checks each against [id, smallest, largest]. Returns null if any is empty or invalid. */
function read(...rules) {
  let ok = true;
  const values = rules.map(([id, min, max]) => {
    const n = toNumber($(id).value);
    const good = n >= min && n <= max;
    $(id).setAttribute("aria-invalid", $(id).value !== "" && !good);
    if (!good) ok = false;
    return n;
  });
  return ok ? values : null;
}
const show = (id, text) => $(id).textContent = text;
/* Rounds a needed score UP, so the answer is never slightly too low */
const roundUp = n => (Math.ceil(n * 100 - 1e-7) / 100).toFixed(2);

function finalGrade() {
  const v = read(["fNow",0,150], ["fWeight",0.01,100], ["fTarget",0,150]);
  if (!v) return show("finalOut", "Fill in all boxes. Grades: 0 to 150. Weight: above 0, up to 100.");
  const [now, weight, target] = v, w = weight / 100;
  const need = (target - now * (1 - w)) / w;
  show("finalOut", need <= 0 ? "You reach your target even with 0% on the final." :
    `You need ${roundUp(need)}% on the final.` + (need > 100 ? " That takes extra credit." : ""));
}

function goal() {
  const v = read(["gNow",0,6], ["gDone",0,1000], ["gTarget",0,6], ["gLeft",0.01,1000]);
  if (!v) return show("goalOut", "Fill in all boxes. GPA: 0 to 6. Remaining credits must be above 0.");
  const [now, done, target, left] = v;
  const need = (target * (done + left) - now * done) / left;
  show("goalOut", need <= 0 ? "You’ll meet your target whatever grades you earn." :
    `You need an average GPA of ${roundUp(need)} in your remaining credits.` +
    (need > 4 ? " This is above 4.0, so it isn’t possible unweighted. Check whether weighted classes can get you there." : ""));
}

function percent() {
  const v = read(["pGot",0,100000], ["pMax",0.01,100000]);
  if (!v) return show("percentOut", "Enter points earned and points possible (above 0).");
  const pct = v[0] / v[1] * 100; // not rounded
  const cutoffs = [97,93,90,87,83,80,77,73,70,67,63,60,0];
  /* The tiny 1e-9 only corrects computer arithmetic, such as 56.99999999999999 for 57 */
  const letterFor = p => GRADES[cutoffs.findIndex(c => p + 1e-9 >= c)][0];
  const letter = letterFor(pct);
  /* Round for display. If rounding would reach the next letter, round down instead. */
  let shown = round(pct);
  if (letterFor(Number(shown)) !== letter) shown = (Math.floor(pct * 100) / 100).toFixed(2);
  show("percentOut", `${shown}% (${letter} on a common scale)`);
}

function rank() {
  const v = read(["rRank",1,100000], ["rSize",1,100000]);
  if (!v || !v.every(Number.isInteger) || v[0] > v[1])
    return show("rankOut", "Enter whole numbers. Your rank can’t be larger than the class size.");
  show("rankOut", `You are in the top ${roundUp(v[0] / v[1] * 100)}% of your class.`);
}

function cumulative() {
  let points = 0, credits = 0, bad = false;
  for (const row of $("semesters").children) {
    const g = row.querySelector(".sg").value, c = row.querySelector(".sc").value;
    if (!g && !c) continue;
    const gpa = toNumber(g), cr = toNumber(c);
    if (gpa >= 0 && gpa <= 6 && cr > 0 && cr <= 200) { points += gpa * cr; credits += cr; }
    else bad = true;
  }
  show("cumulativeOut", bad ? "Each semester needs a GPA (0 to 6) and credits (above 0, up to 200)." :
    credits ? `Cumulative GPA: ${round(points / credits)} over ${Number(credits.toFixed(3))} credits` : "Enter at least one semester.");
}

function addSemester() {
  const row = $("semRow").content.firstElementChild.cloneNode(true);
  row.querySelector("button").addEventListener("click", () => { row.remove(); cumulative(); });
  $("semesters").appendChild(row);
}

/* ===== 9. Start whichever calculator is on this page ===== */
for (const [page, update] of [["final",finalGrade], ["goal",goal], ["percent",percent], ["rank",rank], ["cumulative",cumulative]]) {
  if (!$(page + "View")) continue;
  if (page === "cumulative") {
    $("addSem").addEventListener("click", () => { addSemester(); cumulative(); });
    addSemester(); addSemester();
  }
  $(page + "View").addEventListener("input", update);
  update();
}
