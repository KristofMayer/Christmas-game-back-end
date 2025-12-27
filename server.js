import "dotenv/config";
import express from "express";
import cors from "cors";
import { createClient } from "@supabase/supabase-js";

const app = express();
app.use(cors());
app.use(express.json());

const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, ADMIN_KEY } = process.env;

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY || !ADMIN_KEY) {
  throw new Error("Missing credentials from env file");
}

const supabase = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY);

function requireAdmin(req, res, next) {
  const key = req.header("x-admin-key");
  if (!key || key !== ADMIN_KEY)
    return res.status(401).json({ error: "Unauthorized" });
  next();
}

app.get("/health", (req, res) => res.json({ ok: true }));

app.post("/api/wishes", async (req, res) => {
  const name = String(req.body?.name ?? "").trim();
  const wish = String(req.body?.wish ?? "").trim();

  if (name.length < 1 || name.length > 60) {
    return res
      .status(400)
      .json({ error: "Name must be 1-60 characters long." });
  }
  if (wish.length < 1 || wish.length > 500) {
    return res.status(400).json({ error: "Whish must be 1-500 characters." });
  }

  const ip =
    req.headers["x-forwarded-for"]?.toString().split(",")[0]?.trim() || req.ip;
  const ip_hash = ip ? `ip_${Buffer.from(ip).toString("base64")}` : null;

  const { data, error } = await supabase
    .from("wishes")
    .insert([{ name, wish, ip_hash }])
    .select("id, created_at")
    .single();

  if (error) return res.status(500).json({ error: error.message });

  res.status(201).json({ ok: true, id: data.id, created_at: data.created_at });
});

app.get("/api/admin/wishes", requireAdmin, async (req, res) => {
  const { data, error } = await supabase
    .from("wishes")
    .select("id, name, wish, created_at")
    .order("created_at", { ascending: false })
    .limit(500);

  if (error) return res.status(500).json({ error: error.message });

  res.json({ wishes: data });
});

app.listen(process.env.PORT || 3001, () => {
  console.log(
    `Backened listening on http://localhost:${process.env.PORT || 3001}`,
  );
});
