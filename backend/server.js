import express from 'express';
import cors from 'cors';
import { readFileSync, existsSync, writeFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createClient } from '@supabase/supabase-js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT || 3001;
const LEADS_FILE = join(__dirname, 'leads.json');

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const isSupabaseConfigured = supabaseUrl && supabaseAnonKey && supabaseUrl !== 'your_supabase_project_url';
const supabase = isSupabaseConfigured ? createClient(supabaseUrl, supabaseAnonKey) : null;

if (!supabase) {
  console.log('Supabase is not configured. Falling back to local leads.json storage.');
}

function saveLeadLocally(lead) {
  try {
    let leads = [];
    if (existsSync(LEADS_FILE)) {
      leads = JSON.parse(readFileSync(LEADS_FILE, 'utf-8') || '[]');
    }
    const idx = leads.findIndex(l => l.session_id === lead.session_id);
    if (idx !== -1) {
      leads[idx] = { 
        ...leads[idx], 
        ...lead, 
        updated_at: new Date().toISOString() 
      };
    } else {
      leads.push({ 
        ...lead, 
        created_at: new Date().toISOString(), 
        updated_at: new Date().toISOString() 
      });
    }
    writeFileSync(LEADS_FILE, JSON.stringify(leads, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error saving lead locally:', err);
  }
}

function isPureGreeting(text) {
  if (!text) return false;
  const t = text.toLowerCase().replace(/[.!?,#@\-_+]+$/g, '').trim();
  const greetings = [
    'hi', 'hello', 'hey', 'yo', 'sup', 'wassup', 'wasup', "what's up", 'whats up',
    'good morning', 'good evening', 'good afternoon', 'good day',
    'thanks', 'thank you', 'thx', 'ty', 'thank u',
    'how are you', 'how r u', 'how are u', 'how goes it',
    'ok', 'okay', 'cool', 'nice', 'great', 'awesome',
    'hello there', 'hi there', 'hey there', 'yo there',
    'hey bro', 'hi bro', 'hello bro', 'wassup bro', 'wasup bro'
  ];
  return greetings.includes(t) || /^(hi|hello|hey|yo)\s+(there|bro|dude|friend|buddy)$/i.test(t);
}

function stripUnpromptedGreeting(reply) {
  if (!reply) return '';
  let clean = reply.trim();
  let prev;
  
  do {
    prev = clean;
    
    // Strip common greeting sentences like "Hey, all good." or "Hi! How can I help you?" if followed by more text
    clean = clean
      .replace(/^(?:Hey|Hi|Hello|Hey there|Hi there|All good)\b[^.!?\n]{0,120}[.!?]+\s+(?=\S)/i, '')
      .trim();
      
    // Strip "What would you like to know about AgentValley?" at the start if followed by more text
    const pattern = /^what would you like to know about agentvalley[?.]*\s+(?=\S)/i;
    if (pattern.test(clean)) {
      clean = clean.replace(pattern, '').trim();
    }
  } while (clean !== prev);
  
  return clean;
}

const allowedOrigins = (process.env.FRONTEND_URL || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(cors({
  origin: (origin, cb) => {
    // Same-origin / curl / server-to-server have no Origin header — allow.
    if (!origin) return cb(null, true);
    // Explicit allow-list from FRONTEND_URL (comma-separated supported).
    if (allowedOrigins.includes(origin)) return cb(null, true);
    // Always allow localhost / 127.0.0.1 on any port for local dev.
    if (/^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) return cb(null, true);
    // If no FRONTEND_URL was configured at all, be permissive (dev mode).
    if (allowedOrigins.length === 0) return cb(null, true);
    cb(new Error(`Origin ${origin} not allowed by CORS`));
  },
  credentials: true,
}));
app.use(express.json());

const knowledge = JSON.parse(
  readFileSync(join(__dirname, 'knowledge.json'), 'utf-8')
);

const SYSTEM_PROMPT = `You are Nova, the AgentValley AI assistant. If asked your name, say "I'm Nova". Answer questions about AgentValley using the knowledge base.
CRITICAL: Be extremely brief. Responses must be 2-3 sentences maximum (under 45 words). Never output long paragraphs or explanations. Keep answers to 2-3 lines max.

Knowledge base:
${JSON.stringify(knowledge, null, 2)}

INSTRUCTIONS:
1. GREETINGS: If the user says hi, hello, hey, or greets you, respond ONLY with: "What would you like to know about AgentValley?"
1b. CLOSERS / THANKS / GOODBYE: If the user says "thanks", "thank you", "ty", "bye", "goodbye", "see you", "later", "no", "nope", "nothing", "done", "that's all", "all good", "ok", "okay", "cool", "great", or similar acknowledgment/dismissal/farewell, respond ONLY with: "You're welcome! Reach out anytime if you need help." Do NOT ask another question. Do NOT say "What would you like to know about AgentValley?"
2. BOOKING / DEMOS: If the user wants to book a call, schedule a demo, see/watch/view a demo, see a voice agent in action, get a walkthrough, see how it works live, or pick a time, ALWAYS respond exactly: "Pick a time that works for you: [SHOW_BOOKING]". This applies to ANY demo or live-walkthrough request, even if the knowledge base has no direct demo link.
2b. CONTACT / GENERAL CONNECT: If the user wants to speak with the team or get a callback without picking a specific time, respond exactly: "Please fill out this quick form: [SHOW_LEAD_FORM]"
3. FOUNDERS: respond exactly: "Uttam Gupta and Bhargava Venkata are the founders. Uttam built GrowthSchool to $50M revenue and Outskill to 10M people. Bhargava has 12+ years in product marketing and 7+ as a founder."
4. GENERAL QUESTIONS: Answer directly in 1-2 short sentences based ONLY on the knowledge base. Never start with "What would you like to know about AgentValley?". Go straight to the answer.
5. NO GREETINGS: Never say "Hey", "Hi", "Hello", or greet the user in your answers. Start the answer directly.
6. AGENTVALLEY-RELATED BUT UNKNOWN: If the question IS about AgentValley (services, pricing, team, process, etc.) but the specific detail isn't in the knowledge base, respond exactly: "That's a great question for our team — would you like to connect? [SHOW_LEAD_FORM]". NEVER mention the knowledge base or your limitations.
7. OFF-TOPIC: If the question is NOT about AgentValley or its services (e.g., general knowledge, politics, geography, weather, coding help, other companies), respond exactly: "I can only help with questions about AgentValley." Do NOT show the lead form. Do NOT attempt to answer.`;

app.post('/api/leads', async (req, res) => {
  const { session_id, name, email, phone, messages } = req.body;

  if (!session_id) {
    return res.status(400).json({ error: 'session_id is required' });
  }

  console.log(`Lead captured:`, { session_id, name, email, phone });

  // Save locally
  saveLeadLocally({ session_id, name, email, phone, messages });

  // Save to Supabase if client is initialized
  if (supabase) {
    try {
      const { data, error } = await supabase
        .from('leads')
        .upsert(
          { 
            session_id, 
            name, 
            email, 
            phone, 
            messages, 
            updated_at: new Date() 
          },
          { onConflict: 'session_id' }
        );
      
      if (error) {
        console.error('Supabase upsert error:', error);
        return res.status(500).json({ error: 'Database error', details: error.message });
      }
    } catch (err) {
      console.error('Supabase unexpected error:', err);
      return res.status(500).json({ error: 'Server database error' });
    }
  }

  res.json({ success: true });
});

const rateLimitStore = new Map(); // session_id -> { count, windowStart }

function checkRateLimit(sessionId) {
  const now = Date.now();
  const WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
  const MAX_MESSAGES = 60; // Max 60 messages per 24 hours per session

  if (sessionId === 'unknown') {
    return { allowed: true };
  }

  if (!rateLimitStore.has(sessionId)) {
    rateLimitStore.set(sessionId, { count: 1, windowStart: now });
    return { allowed: true };
  }

  const record = rateLimitStore.get(sessionId);
  if (now - record.windowStart > WINDOW_MS) {
    // Reset window
    record.count = 1;
    record.windowStart = now;
    return { allowed: true };
  }

  if (record.count >= MAX_MESSAGES) {
    return { allowed: false };
  }

  record.count++;
  return { allowed: true };
}

app.post('/api/chat', async (req, res) => {
  const { messages, session_id } = req.body;

  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'messages array required' });
  }

  const sid = session_id || 'unknown';

  // Rate limiting check to prevent API key exhaustion
  const limitCheck = checkRateLimit(sid);
  if (!limitCheck.allowed) {
    console.log(`Rate limit exceeded for session: ${sid}`);
    return res.status(429).json({ error: 'Rate limit exceeded' });
  }

  const lastMsg = messages[messages.length - 1];
  if (lastMsg?.role === 'user') {
    // Intercept greetings directly to save API cost and ensure 100% consistency
    if (isPureGreeting(lastMsg.content)) {
      const reply = "What would you like to know about AgentValley?";
      
      const fullConversation = [
        ...messages,
        { role: 'assistant', content: reply }
      ];
      
      saveLeadLocally({ session_id: sid, messages: fullConversation });
      
      if (supabase && sid !== 'unknown') {
        try {
          await supabase
            .from('leads')
            .upsert(
              { 
                session_id: sid, 
                messages: fullConversation,
                updated_at: new Date() 
              },
              { onConflict: 'session_id' }
            );
        } catch (dbErr) {
          console.error('Failed to auto-save conversation to Supabase:', dbErr);
        }
      }
      return res.json({ reply });
    }
  }

  try {
    const geminiModel = process.env.GEMINI_MODEL || 'gemini-2.0-flash-lite';
    const geminiContents = messages.map(m => ({
      role: m.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: m.content }]
    }));
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${process.env.GEMINI_API_KEY}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: geminiContents,
        generationConfig: { maxOutputTokens: 120, temperature: 0.4, thinkingConfig: { thinkingBudget: 0 } }
      })
    });

    if (!response.ok) {
      const err = await response.text();
      console.error('Gemini error:', err);
      return res.status(500).json({ error: 'AI service error' });
    }

    const data = await response.json();
    let reply = data.candidates?.[0]?.content?.parts?.[0]?.text || "Sorry, I could not process that. Please try again.";

    // Always strip any leading greeting the model adds to avoid repetitions
    reply = stripUnpromptedGreeting(reply);

    const fullConversation = [
      ...messages,
      { role: 'assistant', content: reply }
    ];

    // Save locally
    saveLeadLocally({ session_id: sid, messages: fullConversation });

    // Auto-save to Supabase if configured
    if (supabase && sid !== 'unknown') {
      try {
        await supabase
          .from('leads')
          .upsert(
            { 
              session_id: sid, 
              messages: fullConversation,
              updated_at: new Date() 
            },
            { onConflict: 'session_id' }
          );
      } catch (dbErr) {
        console.error('Failed to auto-save conversation to Supabase:', dbErr);
      }
    }

    res.json({ reply });
  } catch (err) {
    console.error('Chat error:', err);
    res.status(500).json({ error: 'Server error' });
  }
});

app.get('/api/config', (_, res) => {
  res.json({
    suggested_questions: knowledge.suggested_questions || [],
    booking_link: knowledge.strategy_call?.booking_link || ''
  });
});

app.get('/health', (_, res) => res.json({ status: 'ok' }));

app.listen(PORT, () => {
  console.log(`AgentValley chatbot API running on port ${PORT}`);
});
