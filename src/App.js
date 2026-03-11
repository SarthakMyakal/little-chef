import { useState, useEffect, useRef } from "react";

/* ── Design tokens ── */
const C = {
  bg: "#faf8f4",
  surface: "#ffffff",
  surfaceAlt: "#f5f2ec",
  border: "#e8e2d9",
  borderStrong: "#d4cab8",
  text: "#2c2416",
  textMid: "#6b5c44",
  textSoft: "#a0917c",
  accent: "#c17f4a",
  accentLight: "#f5ebe0",
  accentDeep: "#9a6235",
  green: "#5a8a5a",
  greenLight: "#eef5ee",
  greenBorder: "#b8d4b8",
  red: "#c0504a",
  shadow: "0 2px 12px rgba(44,36,22,0.08)",
  shadowLg: "0 8px 32px rgba(44,36,22,0.12)",
};

const SKILL_LEVELS = [
  { id: "beginner", label: "Beginner", emoji: "🌱", desc: "Simple & forgiving" },
  { id: "intermediate", label: "Home Cook", emoji: "🍳", desc: "Some technique" },
  { id: "advanced", label: "Chef Mode", emoji: "👨‍🍳", desc: "Complex & bold" },
];

const DIETARY_FILTERS = [
  { id: "vegetarian", label: "Vegetarian", emoji: "🥦" },
  { id: "vegan", label: "Vegan", emoji: "🌿" },
  { id: "gluten-free", label: "Gluten-Free", emoji: "🌾" },
  { id: "dairy-free", label: "Dairy-Free", emoji: "🥛" },
  { id: "low-carb", label: "Low-Carb", emoji: "🥩" },
];

const SUGGESTED = ["eggs","butter","garlic","onion","tomatoes","pasta","rice","chicken","cheese","milk","flour","potatoes","lemon","spinach"];

export default function LittleChef() {
  const [tab, setTab] = useState("cook");
  const [ingredients, setIngredients] = useState([]);
  const [inputVal, setInputVal] = useState("");
  const [skill, setSkill] = useState("beginner");
  const [diets, setDiets] = useState([]);
  const [recipe, setRecipe] = useState(null);
  const [loading, setLoading] = useState(false);
  const [detecting, setDetecting] = useState(false);
  const [error, setError] = useState(null);
  const [imgPreview, setImgPreview] = useState(null);
  const [saved, setSaved] = useState([]);
  const [savedMsg, setSavedMsg] = useState(false);
  const [grocery, setGrocery] = useState([]);
  const [checked, setChecked] = useState({});
  const [viewing, setViewing] = useState(null);

  // Sous Chef chat
  const [chatOpen, setChatOpen] = useState(false);
  const [messages, setMessages] = useState([
    { role: "assistant", content: "Hey! I'm your Sous Chef 👨‍🍳 Ask me anything — recipes, techniques, substitutions, or questions about your current dish!" }
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [audioError, setAudioError] = useState(null);
  const chatEndRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  useEffect(() => { try { const s = sessionStorage.getItem("lc_saved"); if (s) setSaved(JSON.parse(s)); } catch {} }, []);
  useEffect(() => { if (chatOpen) chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages, chatOpen]);

  const persist = (list) => { try { sessionStorage.setItem("lc_saved", JSON.stringify(list)); } catch {} };

  const addIng = (v) => {
    const val = (v || inputVal).trim().toLowerCase();
    if (val && !ingredients.includes(val)) setIngredients(p => [...p, val]);
    setInputVal("");
  };
  const removeIng = (i) => setIngredients(ingredients.filter(x => x !== i));
  const toggleDiet = (id) => setDiets(p => p.includes(id) ? p.filter(d => d !== id) : [...p, id]);

  const handleKey = (e) => { if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addIng(); } };

  const handleImg = async (e) => {
    const file = e.target.files[0]; if (!file) return;
    setDetecting(true); setError(null);
    const reader = new FileReader();
    reader.onload = async (ev) => {
      setImgPreview(ev.target.result);
      try {
        const res = await fetch("/api/chat", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "claude-sonnet-4-20250514", max_tokens: 500,
            messages: [{ role: "user", content: [
              { type: "image", source: { type: "base64", media_type: file.type, data: ev.target.result.split(",")[1] } },
              { type: "text", text: `Identify ALL visible food ingredients. Return ONLY a JSON array of lowercase names. Example: ["eggs","tomatoes"]. No markdown.` }
            ]}]
          })
        });
        const data = await res.json();
        const text = data.content.map(c => c.text || "").join("");
        const clean = text.replace(/```json|```/g, "").trim();
        const detected = JSON.parse(clean);
        if (Array.isArray(detected)) detected.forEach(d => { if (!ingredients.includes(d.toLowerCase())) setIngredients(p => [...p, d.toLowerCase()]); });
      } catch { setError("Couldn't read image. Add ingredients manually."); }
      finally { setDetecting(false); }
    };
    reader.readAsDataURL(file);
  };

  const generate = async () => {
    if (!ingredients.length) return;
    setLoading(true); setError(null); setRecipe(null);
    const levels = { beginner: "very simple, minimal steps, basic techniques", intermediate: "intermediate with some techniques", advanced: "advanced, complex, professional methods" };
    const dietStr = diets.length ? `Must be ${diets.join(", ")}.` : "";
    try {
      const res = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 1200,
          messages: [{ role: "user", content: `You are a warm chef assistant. Ingredients: ${ingredients.join(", ")}. Suggest the BEST dish. Level: ${levels[skill]}. ${dietStr} Respond ONLY in JSON (no markdown):
{"dish":"","tagline":"","time":"","servings":"","difficulty":"${skill}","dietary":${JSON.stringify(diets)},"missingIngredients":[],"groceryList":[],"steps":[],"tip":"","emoji":""}` }]
        })
      });
      const data = await res.json();
      const text = data.content.map(c => c.text || "").join("");
      setRecipe(JSON.parse(text.replace(/```json|```/g, "").trim()));
    } catch { setError("Couldn't generate a recipe. Please try again!"); }
    finally { setLoading(false); }
  };

  const saveRecipe = () => {
    if (!recipe) return;
    const r = { ...recipe, id: Date.now(), savedAt: new Date().toLocaleDateString() };
    const updated = [r, ...saved.filter(x => x.dish !== recipe.dish)];
    setSaved(updated); persist(updated); setSavedMsg(true); setTimeout(() => setSavedMsg(false), 2000);
  };
  const unsave = (id) => { const u = saved.filter(r => r.id !== id); setSaved(u); persist(u); if (viewing?.id === id) setViewing(null); };
  const addToGrocery = () => { if (!recipe?.groceryList) return; const n = recipe.groceryList.filter(i => !grocery.includes(i)); setGrocery([...grocery, ...n]); setTab("grocery"); };
  const toggleCheck = (item) => setChecked(p => ({ ...p, [item]: !p[item] }));
  const clearDone = () => { setGrocery(grocery.filter(i => !checked[i])); setChecked({}); };
  const copyGrocery = () => navigator.clipboard.writeText(grocery.map(i => `${checked[i] ? "✓" : "•"} ${i}`).join("\n")).catch(() => {});
  const reset = () => { setRecipe(null); setIngredients([]); setImgPreview(null); setError(null); };
  const isAlreadySaved = recipe && saved.some(r => r.dish === recipe.dish);

  // Sous Chef chat
  const sendChat = async (text) => {
    if (!text.trim() || chatLoading) return;
    const userMsg = { role: "user", content: text.trim() };
    const history = [...messages, userMsg];
    setMessages(history);
    setChatInput("");
    setChatLoading(true);
    try {
      const context = recipe ? `The user is currently looking at a recipe for "${recipe.dish}" with ingredients: ${ingredients.join(", ")}.` : "The user is using Little Chef, a cooking assistant app.";
      const res = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514", max_tokens: 600,
          system: `You are a friendly, knowledgeable Sous Chef assistant inside a cooking app. ${context} Give warm, concise, practical cooking advice. Use emojis sparingly. Keep responses short and conversational.`,
          messages: history.map(m => ({ role: m.role, content: m.content }))
        })
      });
      const data = await res.json();
      const reply = data.content.map(c => c.text || "").join("");
      setMessages([...history, { role: "assistant", content: reply }]);
    } catch { setMessages([...history, { role: "assistant", content: "Sorry, I had trouble connecting. Please try again!" }]); }
    finally { setChatLoading(false); }
  };

  const startRecording = async () => {
    setAudioError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mr = new MediaRecorder(stream);
      mediaRecorderRef.current = mr;
      audioChunksRef.current = [];
      mr.ondataavailable = (e) => { if (e.data.size > 0) audioChunksRef.current.push(e.data); };
      mr.onstop = async () => {
        stream.getTracks().forEach(t => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: "audio/webm" });
        // Convert audio to text via a simple prompt approach
        // Since we can't use Whisper directly, we'll use a fallback
        setChatInput("🎤 [Voice message recorded — type your question or try again]");
        setAudioError("Voice transcription needs a backend. Type your question instead!");
      };
      mr.start();
      setIsRecording(true);
    } catch { setAudioError("Microphone access denied. Please type your question."); }
  };

  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) { mediaRecorderRef.current.stop(); setIsRecording(false); }
  };

  /* ── Shared card styles ── */
  const card = { background: C.surface, borderRadius: "16px", border: `1px solid ${C.border}`, boxShadow: C.shadow, padding: "24px" };
  const label = { fontSize: "11px", letterSpacing: "2px", textTransform: "uppercase", color: C.textSoft, display: "block", marginBottom: "14px", fontFamily: "Georgia, serif" };
  const chipBase = { borderRadius: "100px", padding: "6px 14px", fontSize: "13px", cursor: "pointer", border: "none", fontFamily: "Georgia, serif", transition: "all 0.15s" };

  const RecipeView = ({ r, onClose, showActions = true }) => (
    <div style={{ background: C.surface, borderRadius: "20px", border: `1px solid ${C.border}`, boxShadow: C.shadowLg, overflow: "hidden", animation: "fadeUp 0.35s ease" }}>
      {/* Hero band */}
      <div style={{ background: `linear-gradient(135deg, ${C.accentLight}, #fff8f0)`, padding: "32px 28px 24px", borderBottom: `1px solid ${C.border}` }}>
        <div style={{ fontSize: "48px", marginBottom: "10px" }}>{r.emoji}</div>
        <h2 style={{ margin: "0 0 6px", fontSize: "clamp(22px,4vw,30px)", fontWeight: "600", color: C.text, fontFamily: "Georgia, serif" }}>{r.dish}</h2>
        <p style={{ margin: "0 0 16px", color: C.accent, fontStyle: "italic", fontSize: "14px" }}>{r.tagline}</p>
        {r.dietary?.length > 0 && (
          <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", marginBottom: "16px" }}>
            {r.dietary.map(d => { const f = DIETARY_FILTERS.find(x => x.id === d); return f ? <span key={d} style={{ background: C.greenLight, border: `1px solid ${C.greenBorder}`, borderRadius: "100px", padding: "3px 10px", fontSize: "11px", color: C.green }}>{f.emoji} {f.label}</span> : null; })}
          </div>
        )}
        <div style={{ display: "flex", gap: "24px", flexWrap: "wrap" }}>
          {[{ l: "Time", v: r.time }, { l: "Serves", v: r.servings }, { l: "Level", v: r.difficulty }].map(s => (
            <div key={s.l}>
              <div style={{ fontSize: "10px", letterSpacing: "2px", textTransform: "uppercase", color: C.textSoft, marginBottom: "2px" }}>{s.l}</div>
              <div style={{ fontSize: "15px", color: C.text, textTransform: "capitalize", fontWeight: "500" }}>{s.v}</div>
            </div>
          ))}
        </div>
      </div>

      <div style={{ padding: "24px 28px", display: "flex", flexDirection: "column", gap: "22px" }}>
        {r.missingIngredients?.length > 0 && (
          <div style={{ background: "#fff9f0", border: `1px solid #f0d8b0`, borderRadius: "12px", padding: "14px 18px" }}>
            <div style={{ fontSize: "11px", letterSpacing: "1px", textTransform: "uppercase", color: C.accent, marginBottom: "6px" }}>🛒 You might also need</div>
            <div style={{ color: C.textMid, fontSize: "14px" }}>{r.missingIngredients.join(", ")}</div>
          </div>
        )}

        <div>
          <div style={label}>How to make it</div>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
            {r.steps.map((step, i) => (
              <div key={i} style={{ display: "flex", gap: "14px", alignItems: "flex-start" }}>
                <div style={{ minWidth: "26px", height: "26px", background: C.accentLight, border: `1px solid #e8c8a0`, borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "11px", color: C.accent, fontWeight: "700", flexShrink: 0 }}>{i + 1}</div>
                <p style={{ margin: 0, lineHeight: "1.65", color: C.textMid, fontSize: "14px" }}>{step}</p>
              </div>
            ))}
          </div>
        </div>

        <div style={{ background: C.accentLight, borderLeft: `3px solid ${C.accent}`, borderRadius: "0 10px 10px 0", padding: "14px 18px" }}>
          <div style={{ fontSize: "11px", letterSpacing: "1px", textTransform: "uppercase", color: C.accent, marginBottom: "5px" }}>👨‍🍳 Chef's tip</div>
          <p style={{ margin: 0, color: C.textMid, fontSize: "14px", fontStyle: "italic", lineHeight: "1.6" }}>{r.tip}</p>
        </div>

        {showActions && (
          <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
            {onClose && <button onClick={onClose} style={{ ...chipBase, flex: 1, minWidth: "100px", padding: "11px", background: C.surfaceAlt, color: C.textMid, border: `1px solid ${C.border}` }}>← Back</button>}
            {!onClose && <>
              <button onClick={reset} style={{ ...chipBase, flex: 1, padding: "11px", background: C.surfaceAlt, color: C.textMid, border: `1px solid ${C.border}` }}>← New</button>
              <button onClick={generate} style={{ ...chipBase, flex: 1, padding: "11px", background: C.accent, color: "#fff", fontWeight: "600" }}>🔀 Different</button>
            </>}
            <button onClick={() => onClose ? unsave(r.id) : saveRecipe()} style={{ ...chipBase, flex: 1, minWidth: "100px", padding: "11px", background: isAlreadySaved && !onClose ? C.accentLight : C.surfaceAlt, color: onClose ? C.red : C.accent, border: `1px solid ${onClose ? "#f0c0b8" : C.borderStrong}` }}>
              {onClose ? "🗑️ Remove" : isAlreadySaved ? "❤️ Saved!" : "🤍 Save"}
            </button>
            <button onClick={addToGrocery} style={{ ...chipBase, flex: 1, minWidth: "100px", padding: "11px", background: C.greenLight, color: C.green, border: `1px solid ${C.greenBorder}` }}>🛒 Grocery List</button>
          </div>
        )}
        {savedMsg && <div style={{ textAlign: "center", color: C.green, fontSize: "13px" }}>✓ Recipe saved!</div>}
      </div>
    </div>
  );

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Georgia', serif", color: C.text }}>
      <style>{`
        @keyframes fadeUp { from { opacity:0; transform:translateY(12px) } to { opacity:1; transform:translateY(0) } }
        @keyframes slideUp { from { opacity:0; transform:translateY(40px) } to { opacity:1; transform:translateY(0) } }
        @keyframes pulse { 0%,100% { transform:scale(1) } 50% { transform:scale(1.08) } }
        @keyframes spin { to { transform:rotate(360deg) } }
        @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.3} }
        input::placeholder, textarea::placeholder { color: #c0b0a0; }
        input:focus, textarea:focus { outline: none; border-color: ${C.accent} !important; }
        ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-track { background: transparent; } ::-webkit-scrollbar-thumb { background: ${C.borderStrong}; border-radius: 4px; }
        .tab-btn:hover { background: ${C.accentLight} !important; }
        .chip-hover:hover { border-color: ${C.accent} !important; color: ${C.accent} !important; }
      `}</style>

      {/* Top nav */}
      <div style={{ background: C.surface, borderBottom: `1px solid ${C.border}`, padding: "0 24px", position: "sticky", top: 0, zIndex: 100, boxShadow: "0 1px 8px rgba(44,36,22,0.06)" }}>
        <div style={{ maxWidth: "700px", margin: "0 auto", display: "flex", alignItems: "center", justifyContent: "space-between", height: "60px" }}>
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "24px" }}>🍽️</span>
            <span style={{ fontSize: "18px", fontWeight: "600", color: C.text, letterSpacing: "-0.3px" }}>Little Chef</span>
          </div>
          <div style={{ display: "flex", gap: "4px" }}>
            {[{ id: "cook", label: "Cook" }, { id: "saved", label: `Saved${saved.length ? ` (${saved.length})` : ""}` }, { id: "grocery", label: `Grocery${grocery.length ? ` (${grocery.length})` : ""}` }].map(t => (
              <button key={t.id} className="tab-btn" onClick={() => { setTab(t.id); setViewing(null); }} style={{
                padding: "7px 14px", borderRadius: "10px", border: "none", cursor: "pointer", fontSize: "13px", fontFamily: "Georgia, serif",
                background: tab === t.id ? C.accentLight : "transparent",
                color: tab === t.id ? C.accent : C.textMid,
                fontWeight: tab === t.id ? "600" : "400",
                transition: "all 0.15s"
              }}>{t.label}</button>
            ))}
          </div>
        </div>
      </div>

      {/* Page content */}
      <div style={{ maxWidth: "700px", margin: "0 auto", padding: "36px 20px 120px" }}>

        {/* Header */}
        <div style={{ textAlign: "center", marginBottom: "36px", animation: "fadeUp 0.4s ease" }}>
          <h1 style={{ fontSize: "clamp(28px,5vw,40px)", fontWeight: "400", color: C.text, margin: "0 0 8px", letterSpacing: "-0.5px" }}>
            What's in your kitchen today?
          </h1>
          <p style={{ fontSize: "15px", color: C.textSoft, margin: 0, fontStyle: "italic" }}>Turn your ingredients into something delicious ✨</p>
        </div>

        {/* ── COOK TAB ── */}
        {tab === "cook" && !recipe && (
          <div style={{ display: "flex", flexDirection: "column", gap: "20px", animation: "fadeUp 0.4s ease" }}>

            {/* Skill */}
            <div style={card}>
              <span style={label}>Cooking Level</span>
              <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
                {SKILL_LEVELS.map(lv => (
                  <button key={lv.id} onClick={() => setSkill(lv.id)} style={{
                    flex: 1, minWidth: "120px", padding: "12px 14px", borderRadius: "12px", cursor: "pointer", textAlign: "left", fontFamily: "Georgia, serif", transition: "all 0.15s",
                    border: skill === lv.id ? `2px solid ${C.accent}` : `2px solid ${C.border}`,
                    background: skill === lv.id ? C.accentLight : C.bg,
                    color: skill === lv.id ? C.text : C.textMid,
                  }}>
                    <div style={{ fontSize: "18px", marginBottom: "4px" }}>{lv.emoji}</div>
                    <div style={{ fontSize: "13px", fontWeight: "600" }}>{lv.label}</div>
                    <div style={{ fontSize: "11px", color: C.textSoft, marginTop: "2px" }}>{lv.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Dietary */}
            <div style={card}>
              <span style={label}>Dietary Preferences <span style={{ fontWeight: "normal", textTransform: "none", letterSpacing: 0, color: C.border }}>— optional</span></span>
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap" }}>
                {DIETARY_FILTERS.map(f => (
                  <button key={f.id} onClick={() => toggleDiet(f.id)} style={{
                    ...chipBase,
                    background: diets.includes(f.id) ? C.greenLight : C.bg,
                    border: `1px solid ${diets.includes(f.id) ? C.greenBorder : C.border}`,
                    color: diets.includes(f.id) ? C.green : C.textMid,
                  }}>{f.emoji} {f.label}</button>
                ))}
              </div>
            </div>

            {/* Ingredients */}
            <div style={card}>
              <span style={label}>Your Ingredients</span>

              {ingredients.length > 0 && (
                <div style={{ display: "flex", flexWrap: "wrap", gap: "8px", marginBottom: "16px" }}>
                  {ingredients.map(ing => (
                    <span key={ing} style={{ background: C.accentLight, border: `1px solid #e8c8a0`, borderRadius: "100px", padding: "6px 12px", fontSize: "13px", display: "flex", alignItems: "center", gap: "7px", color: C.textMid }}>
                      {ing}
                      <span onClick={() => removeIng(ing)} style={{ cursor: "pointer", color: C.textSoft, fontSize: "14px", lineHeight: 1 }}>×</span>
                    </span>
                  ))}
                </div>
              )}

              <div style={{ display: "flex", gap: "8px", marginBottom: "14px" }}>
                <input value={inputVal} onChange={e => setInputVal(e.target.value)} onKeyDown={handleKey}
                  placeholder="Type an ingredient, press Enter…"
                  style={{ flex: 1, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "11px 14px", fontSize: "14px", color: C.text, background: C.bg, fontFamily: "Georgia, serif", transition: "border-color 0.15s" }}
                />
                <button onClick={() => addIng()} style={{ background: C.accentLight, border: `1px solid #e8c8a0`, borderRadius: "10px", padding: "11px 16px", color: C.accent, cursor: "pointer", fontSize: "18px", lineHeight: 1 }}>+</button>
              </div>

              <label style={{ display: "flex", alignItems: "center", gap: "10px", padding: "11px 14px", borderRadius: "10px", border: `1px dashed ${C.borderStrong}`, cursor: detecting ? "wait" : "pointer", color: detecting ? C.accent : C.textSoft, fontSize: "13px", marginBottom: "16px", background: detecting ? C.accentLight : "transparent", transition: "all 0.15s" }}>
                {detecting ? <><span style={{ display: "inline-block", animation: "spin 1s linear infinite" }}>🔍</span> Detecting ingredients…</> : "📷 Upload a photo — AI will detect your ingredients"}
                <input type="file" accept="image/*" capture="environment" onChange={handleImg} style={{ display: "none" }} disabled={detecting} />
              </label>
              {imgPreview && !detecting && <div style={{ fontSize: "12px", color: C.green, marginBottom: "14px" }}>✓ Ingredients detected and added!</div>}

              <div>
                <div style={{ fontSize: "11px", color: C.textSoft, marginBottom: "10px", letterSpacing: "1px", textTransform: "uppercase" }}>Quick add</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: "6px" }}>
                  {SUGGESTED.filter(s => !ingredients.includes(s)).slice(0, 10).map(s => (
                    <button key={s} className="chip-hover" onClick={() => addIng(s)} style={{ ...chipBase, background: "transparent", border: `1px solid ${C.border}`, color: C.textSoft, padding: "5px 12px", fontSize: "12px" }}>+ {s}</button>
                  ))}
                </div>
              </div>
            </div>

            <button onClick={generate} disabled={!ingredients.length || loading} style={{
              width: "100%", padding: "16px", borderRadius: "14px", border: "none",
              background: ingredients.length ? C.accent : C.border,
              color: ingredients.length ? "#fff" : C.textSoft,
              fontSize: "16px", fontWeight: "600", cursor: ingredients.length ? "pointer" : "not-allowed",
              fontFamily: "Georgia, serif", boxShadow: ingredients.length ? `0 4px 16px rgba(193,127,74,0.35)` : "none",
              transition: "all 0.2s"
            }}>
              {loading ? "🍳 Cooking up your recipe…" : "✨ Find My Perfect Dish"}
            </button>
            {error && <div style={{ textAlign: "center", color: C.red, fontSize: "14px" }}>{error}</div>}
          </div>
        )}

        {tab === "cook" && recipe && <RecipeView r={recipe} />}

        {/* ── SAVED TAB ── */}
        {tab === "saved" && (
          <div style={{ animation: "fadeUp 0.3s ease" }}>
            {viewing ? <RecipeView r={viewing} onClose={() => setViewing(null)} /> : saved.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px" }}>
                <div style={{ fontSize: "48px", marginBottom: "14px" }}>🤍</div>
                <p style={{ fontSize: "16px", color: C.textMid, margin: 0 }}>No saved recipes yet.</p>
                <p style={{ fontSize: "13px", color: C.textSoft, marginTop: "6px" }}>Generate a dish and tap Save to keep it here.</p>
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {saved.map(r => (
                  <div key={r.id} onClick={() => setViewing(r)} style={{ background: C.surface, borderRadius: "16px", padding: "18px 20px", border: `1px solid ${C.border}`, boxShadow: C.shadow, cursor: "pointer", display: "flex", alignItems: "center", gap: "14px", transition: "box-shadow 0.15s" }}>
                    <div style={{ fontSize: "34px" }}>{r.emoji}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: "15px", fontWeight: "600", color: C.text, marginBottom: "3px" }}>{r.dish}</div>
                      <div style={{ fontSize: "12px", color: C.textSoft }}>{r.time} · {r.difficulty} · {r.savedAt}</div>
                      {r.dietary?.length > 0 && <div style={{ fontSize: "11px", color: C.green, marginTop: "3px" }}>{r.dietary.join(", ")}</div>}
                    </div>
                    <div style={{ color: C.borderStrong, fontSize: "18px" }}>›</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ── GROCERY TAB ── */}
        {tab === "grocery" && (
          <div style={{ animation: "fadeUp 0.3s ease" }}>
            {grocery.length === 0 ? (
              <div style={{ textAlign: "center", padding: "60px 20px" }}>
                <div style={{ fontSize: "48px", marginBottom: "14px" }}>🛒</div>
                <p style={{ fontSize: "16px", color: C.textMid, margin: 0 }}>Your grocery list is empty.</p>
                <p style={{ fontSize: "13px", color: C.textSoft, marginTop: "6px" }}>Generate a recipe and tap "Grocery List" to add items.</p>
              </div>
            ) : (
              <div style={{ ...card }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "18px" }}>
                  <span style={label}>Shopping List ({grocery.length} items)</span>
                  <div style={{ display: "flex", gap: "8px" }}>
                    <button onClick={copyGrocery} style={{ ...chipBase, padding: "7px 14px", background: C.surfaceAlt, color: C.textMid, border: `1px solid ${C.border}`, fontSize: "12px" }}>📋 Copy</button>
                    {Object.values(checked).some(Boolean) && <button onClick={clearDone} style={{ ...chipBase, padding: "7px 14px", background: "#fff5f4", color: C.red, border: "1px solid #f0c0b8", fontSize: "12px" }}>🗑️ Clear done</button>}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: "2px" }}>
                  {grocery.map(item => (
                    <div key={item} onClick={() => toggleCheck(item)} style={{ display: "flex", alignItems: "center", gap: "12px", padding: "11px 14px", borderRadius: "10px", cursor: "pointer", background: checked[item] ? C.greenLight : "transparent", transition: "background 0.15s" }}>
                      <div style={{ width: "18px", height: "18px", borderRadius: "50%", flexShrink: 0, border: `2px solid ${checked[item] ? C.green : C.borderStrong}`, background: checked[item] ? C.greenLight : "transparent", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "10px", color: C.green, transition: "all 0.15s" }}>{checked[item] ? "✓" : ""}</div>
                      <span style={{ fontSize: "14px", color: checked[item] ? C.textSoft : C.textMid, textDecoration: checked[item] ? "line-through" : "none", transition: "all 0.15s" }}>{item}</span>
                    </div>
                  ))}
                </div>
                <div style={{ marginTop: "14px", paddingTop: "14px", borderTop: `1px solid ${C.border}`, fontSize: "12px", color: C.textSoft, textAlign: "center" }}>
                  {grocery.filter(i => checked[i]).length} of {grocery.length} items done
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── SOUS CHEF BUTTON ── */}
      <button onClick={() => setChatOpen(o => !o)} style={{
        position: "fixed", bottom: "28px", right: "28px", width: "62px", height: "62px",
        borderRadius: "50%", border: "none", cursor: "pointer", zIndex: 200,
        background: chatOpen ? C.text : C.accent,
        color: "#fff", fontSize: chatOpen ? "22px" : "28px",
        boxShadow: `0 6px 24px rgba(193,127,74,0.45)`,
        animation: chatOpen ? "none" : "pulse 2.5s ease-in-out infinite",
        transition: "background 0.2s, font-size 0.15s",
        display: "flex", alignItems: "center", justifyContent: "center"
      }} title="Ask your Sous Chef">
        {chatOpen ? "✕" : "👨‍🍳"}
      </button>

      {/* Label bubble */}
      {!chatOpen && (
        <div style={{
          position: "fixed", bottom: "36px", right: "98px", background: C.text, color: "#fff",
          borderRadius: "20px", padding: "7px 14px", fontSize: "12px", fontFamily: "Georgia, serif",
          boxShadow: C.shadowLg, zIndex: 200, whiteSpace: "nowrap", pointerEvents: "none",
          animation: "fadeUp 0.4s ease"
        }}>
          Ask Sous Chef 🍴
        </div>
      )}

      {/* ── SOUS CHEF CHAT PANEL ── */}
      {chatOpen && (
        <div style={{
          position: "fixed", bottom: "104px", right: "20px", width: "min(380px, calc(100vw - 40px))",
          background: C.surface, borderRadius: "20px", border: `1px solid ${C.border}`,
          boxShadow: "0 16px 60px rgba(44,36,22,0.2)", zIndex: 199,
          display: "flex", flexDirection: "column", overflow: "hidden",
          animation: "slideUp 0.3s ease"
        }}>
          {/* Chat header */}
          <div style={{ background: C.accent, padding: "16px 20px", display: "flex", alignItems: "center", gap: "12px" }}>
            <div style={{ width: "36px", height: "36px", background: "rgba(255,255,255,0.2)", borderRadius: "50%", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "18px" }}>👨‍🍳</div>
            <div>
              <div style={{ color: "#fff", fontWeight: "600", fontSize: "14px" }}>Sous Chef</div>
              <div style={{ color: "rgba(255,255,255,0.75)", fontSize: "11px" }}>Your personal cooking assistant</div>
            </div>
          </div>

          {/* Messages */}
          <div style={{ flex: 1, overflowY: "auto", padding: "16px", display: "flex", flexDirection: "column", gap: "12px", maxHeight: "320px", background: C.bg }}>
            {messages.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.role === "user" ? "flex-end" : "flex-start" }}>
                <div style={{
                  maxWidth: "80%", padding: "10px 14px", borderRadius: m.role === "user" ? "16px 16px 4px 16px" : "16px 16px 16px 4px",
                  background: m.role === "user" ? C.accent : C.surface,
                  color: m.role === "user" ? "#fff" : C.text,
                  fontSize: "13px", lineHeight: "1.55",
                  border: m.role === "assistant" ? `1px solid ${C.border}` : "none",
                  boxShadow: m.role === "assistant" ? C.shadow : "none"
                }}>{m.content}</div>
              </div>
            ))}
            {chatLoading && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{ background: C.surface, border: `1px solid ${C.border}`, borderRadius: "16px 16px 16px 4px", padding: "10px 16px", boxShadow: C.shadow }}>
                  <span style={{ display: "inline-flex", gap: "4px" }}>
                    {[0, 1, 2].map(j => <span key={j} style={{ width: "6px", height: "6px", background: C.accent, borderRadius: "50%", display: "inline-block", animation: `blink 1.2s ease ${j * 0.2}s infinite` }} />)}
                  </span>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>

          {/* Audio error */}
          {audioError && <div style={{ padding: "8px 16px", background: "#fff9f0", fontSize: "12px", color: C.accent, borderTop: `1px solid ${C.border}` }}>{audioError}</div>}

          {/* Input area */}
          <div style={{ padding: "12px 14px", borderTop: `1px solid ${C.border}`, background: C.surface, display: "flex", gap: "8px", alignItems: "flex-end" }}>
            <textarea
              value={chatInput}
              onChange={e => setChatInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendChat(chatInput); } }}
              placeholder="Ask anything about cooking…"
              rows={1}
              style={{
                flex: 1, border: `1px solid ${C.border}`, borderRadius: "10px", padding: "9px 12px",
                fontSize: "13px", color: C.text, background: C.bg, fontFamily: "Georgia, serif",
                resize: "none", lineHeight: "1.4", maxHeight: "80px", overflowY: "auto"
              }}
            />
            {/* Mic button */}
            <button
              onMouseDown={startRecording} onMouseUp={stopRecording} onTouchStart={startRecording} onTouchEnd={stopRecording}
              style={{
                width: "36px", height: "36px", borderRadius: "50%", border: "none", cursor: "pointer",
                background: isRecording ? "#ffeaea" : C.surfaceAlt,
                color: isRecording ? C.red : C.textMid, fontSize: "16px",
                display: "flex", alignItems: "center", justifyContent: "center",
                animation: isRecording ? "pulse 0.8s ease infinite" : "none",
                flexShrink: 0
              }} title="Hold to record"
            >🎤</button>
            {/* Send button */}
            <button onClick={() => sendChat(chatInput)} disabled={!chatInput.trim() || chatLoading} style={{
              width: "36px", height: "36px", borderRadius: "50%", border: "none", cursor: chatInput.trim() ? "pointer" : "not-allowed",
              background: chatInput.trim() ? C.accent : C.border,
              color: "#fff", fontSize: "15px", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0, transition: "background 0.15s"
            }}>↑</button>
          </div>
        </div>
      )}
    </div>
  );
}
