import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const db = new Database("logovault.db");

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS clients (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    contact_person TEXT,
    email TEXT,
    internal_responsible TEXT, -- 自社担当者
    status TEXT DEFAULT 'pending', -- pending, collecting, confirmed, rejected
    interaction_start_date DATE, -- やり取り開始日
    last_interaction_date DATE, -- 最終やり取り日
    interview_status TEXT DEFAULT 'none', -- none, negotiating, scheduled, published, reported
    interview_date DATE, -- 取材日
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS logo_assets (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    file_type TEXT, -- ai, pdf, jpg, png
    drive_link TEXT,
    uploaded_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY(client_id) REFERENCES clients(id)
  );

  CREATE TABLE IF NOT EXISTS usage_constraints (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    expiry_date DATE,
    needs_approval BOOLEAN DEFAULT 0,
    notes TEXT,
    FOREIGN KEY(client_id) REFERENCES clients(id)
  );

  CREATE TABLE IF NOT EXISTS agreements (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    client_id INTEGER,
    type TEXT, -- internal_form, client_form, email_proof
    link_or_proof TEXT,
    FOREIGN KEY(client_id) REFERENCES clients(id)
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE IF NOT EXISTS client_products (
    client_id INTEGER,
    product_id INTEGER,
    implemented_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (client_id, product_id),
    FOREIGN KEY(client_id) REFERENCES clients(id),
    FOREIGN KEY(product_id) REFERENCES products(id)
  );
`);

// Migration: Add new columns if not exists
const migrations = [
  "ALTER TABLE clients ADD COLUMN internal_responsible TEXT",
  "ALTER TABLE clients ADD COLUMN interaction_start_date DATE",
  "ALTER TABLE clients ADD COLUMN last_interaction_date DATE",
  "ALTER TABLE clients ADD COLUMN interview_status TEXT DEFAULT 'none'",
  "ALTER TABLE clients ADD COLUMN interview_date DATE"
];

migrations.forEach(m => {
  try {
    db.exec(m);
  } catch (e) {
    // Column already exists or other error
  }
});

// Seed Products
const productCount = db.prepare("SELECT COUNT(*) as count FROM products").get();
if (productCount.count === 0) {
  const insertProduct = db.prepare("INSERT INTO products (name) VALUES (?)");
  ["GX入門講座", "AIリテラシー講座", "GX検定 ベーシック"].forEach(name => insertProduct.run(name));
}

// Seed Data
const seed = db.prepare("SELECT COUNT(*) as count FROM clients").get();
if (seed.count === 0) {
  const insertClient = db.prepare(`
    INSERT INTO clients (
      name, contact_person, email, internal_responsible, 
      interaction_start_date, last_interaction_date, 
      interview_status, status
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const client1 = insertClient.run("株式会社サンプルテック", "佐藤 健一", "sato@sample-tech.co.jp", "山田 太郎", "2024-01-10", "2024-02-15", "published", "confirmed");
  const client2 = insertClient.run("グローバル・クリエイティブ", "田中 美咲", "tanaka@global-c.com", "佐藤 花子", "2024-02-01", "2024-02-18", "negotiating", "collecting");
  const client3 = insertClient.run("未来デザイン工房", "鈴木 浩二", "suzuki@mirai-d.jp", "山田 太郎", "2024-02-10", "2024-02-12", "none", "pending");

  const insertAsset = db.prepare("INSERT INTO logo_assets (client_id, file_type, drive_link) VALUES (?, ?, ?)");
  insertAsset.run(client1.lastInsertRowid, "ai", "https://drive.google.com/file/d/1");
  insertAsset.run(client1.lastInsertRowid, "png", "https://drive.google.com/file/d/2");
  insertAsset.run(client2.lastInsertRowid, "jpg", "https://drive.google.com/file/d/3");

  const insertConstraint = db.prepare("INSERT INTO usage_constraints (client_id, expiry_date, needs_approval, notes) VALUES (?, ?, ?, ?)");
  insertConstraint.run(client1.lastInsertRowid, "2026-12-31", 0, "販促物全般に使用可能。");
  insertConstraint.run(client2.lastInsertRowid, "2025-06-30", 1, "Webサイト掲載時は事前確認が必要。");

  const insertAgreement = db.prepare("INSERT INTO agreements (client_id, type, link_or_proof) VALUES (?, ?, ?)");
  insertAgreement.run(client1.lastInsertRowid, "internal_form", "https://forms.gle/sample1");
  insertAgreement.run(client2.lastInsertRowid, "email_proof", "https://mail.google.com/mail/u/0/#inbox/123");
}

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // API Routes
  app.post("/api/generate-reminder", async (req, res) => {
    const { clientName, contactPerson, status } = req.body;
    
    try {
      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash-exp",
        contents: `
          クライアント企業「${clientName}」の担当者「${contactPerson}」様宛に、
          ロゴデータの提出を促す丁寧なリマインドメールのドラフトを作成してください。
          現在のステータスは「${status}」です。
          返信期限や、提出が必要な形式（.ai, .pdf, .jpg, .png）についても触れてください。
          日本語で作成してください。
        `,
      });
      res.json({ draft: response.text });
    } catch (error) {
      console.error("Gemini error:", error);
      res.status(500).json({ error: "Failed to generate reminder" });
    }
  });

  app.get("/api/clients", (req, res) => {
    const clients = db.prepare(`
      SELECT 
        c.*, 
        uc.expiry_date, 
        uc.needs_approval,
        (SELECT COUNT(*) FROM logo_assets WHERE client_id = c.id) as asset_count,
        (SELECT COUNT(*) FROM agreements WHERE client_id = c.id) as agreement_count,
        (SELECT COUNT(*) FROM usage_constraints WHERE client_id = c.id) as constraint_count
      FROM clients c
      LEFT JOIN usage_constraints uc ON c.id = uc.client_id
    `).all();

    // Calculate unconfirmed items for each client
    const clientsWithAlerts = clients.map((c: any) => {
      const alerts = [];
      if (c.status === 'pending' || c.status === 'rejected') alerts.push("ステータス未完了");
      if (c.asset_count === 0) alerts.push("ロゴデータ未回収");
      if (c.agreement_count === 0) alerts.push("同意書未登録");
      if (c.constraint_count === 0) alerts.push("利用制約未設定");
      return { ...c, alerts };
    });

    res.json(clientsWithAlerts);
  });

  app.get("/api/products", (req, res) => {
    const products = db.prepare("SELECT * FROM products").all();
    res.json(products);
  });

  app.get("/api/clients/:id", (req, res) => {
    const client = db.prepare("SELECT * FROM clients WHERE id = ?").get(req.params.id);
    if (!client) return res.status(404).json({ error: "Client not found" });

    const assets = db.prepare("SELECT * FROM logo_assets WHERE client_id = ?").all(req.params.id);
    const constraints = db.prepare("SELECT * FROM usage_constraints WHERE client_id = ?").get(req.params.id);
    const agreement = db.prepare("SELECT * FROM agreements WHERE client_id = ?").get(req.params.id);
    const products = db.prepare(`
      SELECT p.* FROM products p
      JOIN client_products cp ON p.id = cp.product_id
      WHERE cp.client_id = ?
    `).all(req.params.id);

    res.json({ ...client, assets, constraints, agreement, products });
  });

  app.post("/api/clients/:id/products", (req, res) => {
    const { product_id } = req.body;
    try {
      db.prepare("INSERT INTO client_products (client_id, product_id) VALUES (?, ?)").run(req.params.id, product_id);
      res.json({ success: true });
    } catch (e) {
      res.status(400).json({ error: "Product already added or invalid" });
    }
  });

  app.delete("/api/clients/:id/products/:productId", (req, res) => {
    db.prepare("DELETE FROM client_products WHERE client_id = ? AND product_id = ?").run(req.params.id, req.params.productId);
    res.json({ success: true });
  });

  app.post("/api/clients", (req, res) => {
    const { name, contact_person, email, internal_responsible, interaction_start_date, last_interaction_date, interview_status, interview_date, status } = req.body;
    const info = db.prepare(`
      INSERT INTO clients (
        name, contact_person, email, internal_responsible, 
        interaction_start_date, last_interaction_date, 
        interview_status, interview_date, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      name, contact_person, email, internal_responsible, 
      interaction_start_date, last_interaction_date, 
      interview_status || 'none', interview_date, status || 'pending'
    );
    res.json({ id: info.lastInsertRowid });
  });

  app.patch("/api/clients/:id", (req, res) => {
    const { 
      status, contact_person, email, internal_responsible, 
      interaction_start_date, last_interaction_date, 
      interview_status, interview_date 
    } = req.body;
    
    const updates = [];
    const params = [];
    
    if (status !== undefined) { updates.push("status = ?"); params.push(status); }
    if (name !== undefined) { updates.push("name = ?"); params.push(name); }
    if (contact_person !== undefined) { updates.push("contact_person = ?"); params.push(contact_person); }
    if (email !== undefined) { updates.push("email = ?"); params.push(email); }
    if (internal_responsible !== undefined) { updates.push("internal_responsible = ?"); params.push(internal_responsible); }
    if (interaction_start_date !== undefined) { updates.push("interaction_start_date = ?"); params.push(interaction_start_date); }
    if (last_interaction_date !== undefined) { updates.push("last_interaction_date = ?"); params.push(last_interaction_date); }
    if (interview_status !== undefined) { updates.push("interview_status = ?"); params.push(interview_status); }
    if (interview_date !== undefined) { updates.push("interview_date = ?"); params.push(interview_date); }
    
    if (updates.length > 0) {
      params.push(req.params.id);
      db.prepare(`UPDATE clients SET ${updates.join(", ")} WHERE id = ?`).run(...params);
    }
    
    res.json({ success: true });
  });

  app.post("/api/clients/:id/assets", (req, res) => {
    const { file_type, drive_link } = req.body;
    db.prepare("INSERT INTO logo_assets (client_id, file_type, drive_link) VALUES (?, ?, ?)").run(req.params.id, file_type, drive_link);
    res.json({ success: true });
  });

  app.post("/api/clients/:id/constraints", (req, res) => {
    const { expiry_date, needs_approval, notes } = req.body;
    const existing = db.prepare("SELECT id FROM usage_constraints WHERE client_id = ?").get(req.params.id);
    if (existing) {
      db.prepare("UPDATE usage_constraints SET expiry_date = ?, needs_approval = ?, notes = ? WHERE client_id = ?").run(expiry_date, needs_approval ? 1 : 0, notes, req.params.id);
    } else {
      db.prepare("INSERT INTO usage_constraints (client_id, expiry_date, needs_approval, notes) VALUES (?, ?, ?, ?)").run(req.params.id, expiry_date, needs_approval ? 1 : 0, notes);
    }
    res.json({ success: true });
  });

  app.post("/api/clients/:id/agreement", (req, res) => {
    const { type, link_or_proof } = req.body;
    const existing = db.prepare("SELECT id FROM agreements WHERE client_id = ?").get(req.params.id);
    if (existing) {
      db.prepare("UPDATE agreements SET type = ?, link_or_proof = ? WHERE client_id = ?").run(type, link_or_proof, req.params.id);
    } else {
      db.prepare("INSERT INTO agreements (client_id, type, link_or_proof) VALUES (?, ?, ?)").run(req.params.id, type, link_or_proof);
    }
    res.json({ success: true });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
