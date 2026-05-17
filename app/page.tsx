"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession, signIn, signOut } from "next-auth/react";

const API = "https://script.google.com/macros/s/AKfycbzPDLMbJCW_FZBTcHp1q0HvxWdSom5ps1VqaWd9u6KQgmbYoB_dy18ZYDopsuCnOkYI/exec";

const CATS: Record<string, string[]> = {
  income:  ["เงินเดือน", "ธุรกิจ", "ลงทุน", "โบนัส", "อื่นๆ"],
  expense: ["อาหาร", "เดินทาง", "ช้อปปิ้ง", "บันเทิง", "อื่นๆ"],
};

const CAT_ICONS: Record<string, string> = {
  อาหาร: "🍜", เดินทาง: "🚗", ช้อปปิ้ง: "🛒", บันเทิง: "🎮", อื่นๆ: "📌",
  เงินเดือน: "🏦", ธุรกิจ: "💼", ลงทุน: "📈", โบนัส: "🎁",
};

const fmt = (n: number) =>
  "฿" + Math.abs(Number(n) || 0).toLocaleString("th-TH", { maximumFractionDigits: 0 });

const todayStr = () => new Date().toISOString().split("T")[0];

interface Transaction {
  type: string; category: string; date: string; note?: string; amount: number;
}
interface Summary { totalIncome: number; totalExpense: number; }

function Toast({ msg, type }: { msg: string; type: string }) {
  if (!msg) return null;
  const color = type === "success"
    ? "bg-green-50 text-green-800 border border-green-200"
    : "bg-red-50 text-red-800 border border-red-200";
  return <div className={`fixed bottom-5 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-lg text-sm font-medium shadow-md ${color}`}>{msg}</div>;
}

function LoginPage() {
  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
      <div className="bg-white rounded-2xl border border-gray-100 p-8 w-full max-w-sm text-center">
        <p className="text-3xl mb-3">💰</p>
        <h1 className="text-xl font-medium text-gray-900 mb-1">รายรับ-รายจ่าย</h1>
        <p className="text-sm text-gray-400 mb-8">บันทึกการเงินส่วนตัว</p>
        <button
          onClick={() => signIn("google")}
          className="w-full flex items-center justify-center gap-3 py-2.5 px-4 border border-gray-200 rounded-xl text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
        >
          <svg width="18" height="18" viewBox="0 0 18 18">
            <path fill="#4285F4" d="M16.51 8H8.98v3h4.3c-.18 1-.74 1.48-1.6 2.04v2.01h2.6a7.8 7.8 0 0 0 2.38-5.88c0-.57-.05-.66-.15-1.18z"/>
            <path fill="#34A853" d="M8.98 17c2.16 0 3.97-.72 5.3-1.94l-2.6-2a4.8 4.8 0 0 1-7.18-2.54H1.83v2.07A8 8 0 0 0 8.98 17z"/>
            <path fill="#FBBC05" d="M4.5 10.52a4.8 4.8 0 0 1 0-3.04V5.41H1.83a8 8 0 0 0 0 7.18l2.67-2.07z"/>
            <path fill="#EA4335" d="M8.98 4.18c1.17 0 2.23.4 3.06 1.2l2.3-2.3A8 8 0 0 0 1.83 5.4L4.5 7.49a4.77 4.77 0 0 1 4.48-3.3z"/>
          </svg>
          เข้าสู่ระบบด้วย Google
        </button>
        <p className="text-xs text-gray-300 mt-6">ข้อมูลของคุณจะถูกแยกเก็บเฉพาะบัญชีของคุณ</p>
      </div>
    </div>
  );
}

function MetricCard({ label, value, color }: { label: string; value: string; color: string }) {
  return (
    <div className="flex-1 bg-gray-50 rounded-xl p-3">
      <p className="text-xs text-gray-400 mb-1">{label}</p>
      <p className={`text-xl font-medium ${color}`}>{value}</p>
    </div>
  );
}

function TxItem({ tx }: { tx: Transaction }) {
  const isIncome = (tx.type || "").toLowerCase() === "income";
  return (
    <div className="flex items-center gap-3 py-3 border-b border-gray-100 last:border-0">
      <div className="w-9 h-9 rounded-lg bg-gray-100 flex items-center justify-center text-lg flex-shrink-0">
        {CAT_ICONS[tx.category] || "💰"}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium truncate">{tx.category || "ไม่ระบุ"}</p>
        <p className="text-xs text-gray-400 mt-0.5">{tx.date}{tx.note ? ` · ${tx.note}` : ""}</p>
      </div>
      <div className="text-right flex-shrink-0">
        <p className={`text-sm font-medium ${isIncome ? "text-green-700" : "text-red-600"}`}>
          {isIncome ? "+" : "-"}{fmt(tx.amount)}
        </p>
        <span className={`text-[10px] px-2 py-0.5 rounded-full ${isIncome ? "bg-green-50 text-green-700" : "bg-red-50 text-red-600"}`}>
          {isIncome ? "รายรับ" : "รายจ่าย"}
        </span>
      </div>
    </div>
  );
}

export default function Page() {
  const { data: session, status } = useSession();
  const [tab, setTab] = useState("list");
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [summary, setSummary] = useState<Summary>({ totalIncome: 0, totalExpense: 0 });
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState({ msg: "", type: "success" });
  const [type, setType] = useState("expense");
  const [cat, setCat] = useState("");
  const [date, setDate] = useState(todayStr());
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");

  const showToast = (msg: string, type = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast({ msg: "", type: "success" }), 2500);
  };

  const userEmail = session?.user?.email || "";

  const loadData = useCallback(async () => {
    if (!userEmail) return;
    setLoading(true);
    try {
      const res = await fetch(`${API}?email=${encodeURIComponent(userEmail)}`, { method: "GET", redirect: "follow" });
      const json = await res.json();
      if (json.success) {
        setTransactions(json.data.transactions || []);
        setSummary(json.data.summary || {});
      } else showToast("โหลดข้อมูลไม่สำเร็จ", "error");
    } catch { showToast("เชื่อมต่อไม่ได้", "error"); }
    finally { setLoading(false); }
  }, [userEmail]);

  useEffect(() => { if (userEmail) loadData(); }, [userEmail, loadData]);

  const handleSubmit = async () => {
    if (!date) return showToast("กรุณาเลือกวันที่", "error");
    if (!cat) return showToast("กรุณาเลือกหมวดหมู่", "error");
    if (!amount || Number(amount) <= 0) return showToast("กรุณากรอกจำนวนเงิน", "error");
    setSaving(true);
    try {
      const res = await fetch(API, {
        method: "POST", redirect: "follow",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify({ email: userEmail, date, type, category: cat, amount: Number(amount), note }),
      });
      const json = await res.json();
      if (json.success) {
        showToast("บันทึกสำเร็จ! 🎉");
        setAmount(""); setNote(""); setCat(""); setDate(todayStr());
        setTab("list"); loadData();
      } else showToast("บันทึกไม่สำเร็จ: " + json.message, "error");
    } catch { showToast("เชื่อมต่อไม่ได้", "error"); }
    finally { setSaving(false); }
  };

  if (status === "loading") return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center">
      <p className="text-gray-400 text-sm">กำลังโหลด...</p>
    </div>
  );

  if (!session) return <LoginPage />;

  const balance = (summary.totalIncome || 0) - (summary.totalExpense || 0);

  return (
    <div className="min-h-screen bg-gray-50 font-sans">
      <div className="max-w-md mx-auto px-4 py-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2.5">
            {session.user?.image && <img src={session.user.image} alt="avatar" className="w-8 h-8 rounded-full" />}
            <div>
              <h1 className="text-sm font-medium text-gray-900 leading-tight">{session.user?.name}</h1>
              <p className="text-xs text-gray-400">{session.user?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button onClick={loadData} className="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-100 transition-colors">
              {loading ? "⏳" : "🔄"}
            </button>
            <button onClick={() => signOut()} className="text-xs text-gray-500 border border-gray-200 rounded-lg px-3 py-1.5 hover:bg-gray-100 transition-colors">
              ออกจากระบบ
            </button>
          </div>
        </div>

        <div className="h-0.5 bg-gray-100 rounded-full mb-4 overflow-hidden">
          <div className={`h-full bg-green-400 rounded-full transition-all duration-300 ${loading || saving ? "w-3/4 animate-pulse" : "w-0"}`} />
        </div>

        <div className="flex gap-2 mb-4">
          <MetricCard label="↑ รายรับ"  value={fmt(summary.totalIncome)}  color="text-green-700" />
          <MetricCard label="↓ รายจ่าย" value={fmt(summary.totalExpense)} color="text-red-600" />
          <MetricCard label="คงเหลือ"   value={fmt(balance)}              color={balance >= 0 ? "text-green-700" : "text-red-600"} />
        </div>

        <div className="flex gap-1.5 mb-4">
          {([ ["list", "📋 รายการ"], ["form", "➕ เพิ่มรายการ"] ] as [string, string][]).map(([key, label]) => (
            <button key={key} onClick={() => setTab(key)}
              className={`px-4 py-1.5 rounded-lg text-sm transition-colors ${tab === key ? "bg-gray-900 text-white" : "border border-gray-200 text-gray-500 hover:bg-gray-100"}`}>
              {label}
            </button>
          ))}
        </div>

        {tab === "list" && (
          <div className="bg-white rounded-2xl border border-gray-100 p-4">
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wide mb-3">รายการล่าสุด</p>
            {transactions.length === 0
              ? <div className="text-center py-10 text-gray-400 text-sm"><p className="text-3xl mb-2">📭</p>ยังไม่มีรายการ</div>
              : [...transactions].reverse().slice(0, 20).map((tx, i) => <TxItem key={i} tx={tx} />)
            }
          </div>
        )}

        {tab === "form" && (
          <div className="bg-white rounded-2xl border border-gray-100 p-4 space-y-4">
            <p className="text-xs font-medium text-gray-400 uppercase tracking-wide">เพิ่มรายการใหม่</p>
            <div className="flex gap-2">
              <button onClick={() => { setType("income"); setCat(""); }}
                className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${type === "income" ? "bg-green-50 text-green-700 border border-green-200" : "border border-gray-200 text-gray-500"}`}>
                ↑ รายรับ
              </button>
              <button onClick={() => { setType("expense"); setCat(""); }}
                className={`flex-1 py-2 rounded-xl text-sm font-medium transition-colors ${type === "expense" ? "bg-red-50 text-red-600 border border-red-200" : "border border-gray-200 text-gray-500"}`}>
                ↓ รายจ่าย
              </button>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-2">หมวดหมู่</p>
              <div className="grid grid-cols-5 gap-1.5">
                {CATS[type].map((c) => (
                  <button key={c} onClick={() => setCat(c)}
                    className={`py-2 rounded-xl text-xs text-center transition-colors ${cat === c ? "bg-gray-900 text-white" : "border border-gray-200 text-gray-500 hover:bg-gray-50"}`}>
                    <span className="block text-base mb-0.5">{CAT_ICONS[c]}</span>{c}
                  </button>
                ))}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <p className="text-xs text-gray-400 mb-1">วันที่</p>
                <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300" />
              </div>
              <div>
                <p className="text-xs text-gray-400 mb-1">จำนวนเงิน (฿)</p>
                <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)}
                  placeholder="0" min="0"
                  className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300" />
              </div>
            </div>
            <div>
              <p className="text-xs text-gray-400 mb-1">หมายเหตุ</p>
              <input type="text" value={note} onChange={(e) => setNote(e.target.value)}
                placeholder="รายละเอียดเพิ่มเติม..."
                className="w-full text-sm border border-gray-200 rounded-xl px-3 py-2 focus:outline-none focus:ring-1 focus:ring-gray-300" />
            </div>
            <button onClick={handleSubmit} disabled={saving}
              className={`w-full py-2.5 rounded-xl text-sm font-medium transition-all active:scale-[0.98] disabled:opacity-60 ${
                type === "income" ? "bg-green-50 text-green-700 border border-green-200 hover:bg-green-100" : "bg-red-50 text-red-600 border border-red-200 hover:bg-red-100"
              }`}>
              {saving ? "⏳ กำลังบันทึก..." : `💾 บันทึก${type === "income" ? "รายรับ" : "รายจ่าย"}`}
            </button>
          </div>
        )}
      </div>
      <Toast msg={toast.msg} type={toast.type} />
    </div>
  );
}
