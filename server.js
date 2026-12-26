const express = require("express");
const fs = require("fs");
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const DATA_FILE = path.join(__dirname, "needs.json");
const ADMIN_KEY = process.env.ADMIN_KEY || "gaza-admin-123";

app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

function readData() {
  if (!fs.existsSync(DATA_FILE)) {
    const seed = [];
    for (let i = 1; i <= 50; i++) {
      seed.push({
        id: i,
        shelter: `مركز إيواء ${((i - 1) % 10) + 1}`,
        area: ["غزة", "خانيونس", "رفح", "دير البلح", "النصيرات"][i % 5],
        skill: ["طبي", "تعليمي", "لوجستي", "تقني", "تنظيمي"][i % 5],
        status: i % 3 === 0 ? "مكتمل" : "مفتوح"
      });
    }
    fs.writeFileSync(DATA_FILE, JSON.stringify(seed, null, 2));
  }
  return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
}

function writeData(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2));
}

function requireAdmin(req, res, next) {
  const key = req.header("x-admin-key");
  if (key !== ADMIN_KEY) {
    return res.status(401).json({ error: "غير مخول: أدخل مفتاح المنسق" });
  }
  next();
}

app.get("/api/needs", (req, res) => {
  const data = readData();
  const { area, skill } = req.query;
  const filtered = data.filter(
    (item) => (!area || item.area === area) && (!skill || item.skill === skill)
  );
  res.json(filtered);
});

app.post("/api/needs", requireAdmin, (req, res) => {
  const data = readData();
  const nextId = data.length ? Math.max(...data.map((x) => x.id)) + 1 : 1;
  const newItem = {
    id: nextId,
    shelter: req.body.shelter || "مركز جديد",
    area: req.body.area || "غزة",
    skill: req.body.skill || "لوجستي",
    status: "مفتوح"
  };
  data.push(newItem);
  writeData(data);
  res.status(201).json(newItem);
});

app.put("/api/needs/:id", requireAdmin, (req, res) => {
  const data = readData();
  const id = Number(req.params.id);
  const item = data.find((x) => x.id === id);
  if (!item) return res.status(404).json({ error: "السجل غير موجود" });
  item.status = req.body.status || item.status;
  writeData(data);
  res.json(item);
});

app.delete("/api/needs/:id", requireAdmin, (req, res) => {
  const data = readData();
  const id = Number(req.params.id);
  const updated = data.filter((x) => x.id !== id);
  if (updated.length === data.length) {
    return res.status(404).json({ error: "السجل غير موجود" });
  }
  writeData(updated);
  res.json({ deleted: id });
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
