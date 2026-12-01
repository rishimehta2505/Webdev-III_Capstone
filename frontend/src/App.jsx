import { useEffect, useState, createContext, useContext } from "react";
import { Routes, Route, Navigate, Link, useNavigate, useParams } from "react-router-dom";
import { Headset, LayoutDashboard, Ticket, Plus, LogOut, Search, Bell, UserRound, Clock3, CheckCircle2, CircleAlert, MessageSquare, ArrowUpRight, Menu, X } from "lucide-react";
import { io } from "socket.io-client";
import api from "./api";

const AuthContext = createContext(null);
const useAuth = () => useContext(AuthContext);

function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try { return JSON.parse(localStorage.getItem("helpdesk_user")); } catch { return null; }
  });
  const [loading, setLoading] = useState(Boolean(localStorage.getItem("helpdesk_token")));
  useEffect(() => {
    if (!localStorage.getItem("helpdesk_token")) { setLoading(false); return; }
    api.get("/auth/me").then(({data}) => {
      setUser(data.user); localStorage.setItem("helpdesk_user", JSON.stringify(data.user));
    }).catch(() => { localStorage.removeItem("helpdesk_token"); localStorage.removeItem("helpdesk_user"); setUser(null); })
      .finally(() => setLoading(false));
  }, []);
  const login = data => {
    localStorage.setItem("helpdesk_token", data.token);
    localStorage.setItem("helpdesk_user", JSON.stringify(data.user));
    setUser(data.user);
  };
  const logout = () => { localStorage.removeItem("helpdesk_token"); localStorage.removeItem("helpdesk_user"); setUser(null); };
  return <AuthContext.Provider value={{user, loading, login, logout}}>{children}</AuthContext.Provider>;
}

function Protected({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="loading">Loading your workspace…</div>;
  return user ? children : <Navigate to="/login" replace />;
}

function AuthPage({ mode }) {
  const { login, user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name:"", email:"", password:"" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => { if (user) navigate("/"); }, [user, navigate]);
  const submit = async e => {
    e.preventDefault(); setError(""); setBusy(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const { data } = await api.post(endpoint, form);
      login(data); navigate("/");
    } catch (err) { setError(err.response?.data?.message || "Something went wrong. Please try again."); }
    finally { setBusy(false); }
  };
  return <div className="auth-wrap">
    <div className="auth-brand"><div className="brand-mark"><Headset size={22}/></div><span>helpdesk</span></div>
    <div className="auth-card">
      <div className="eyebrow">CUSTOMER SUPPORT PORTAL</div>
      <h1>{mode === "login" ? "Welcome back" : "Create your account"}</h1>
      <p className="muted">{mode === "login" ? "Sign in to continue to your support workspace." : "Get help and keep track of your support requests."}</p>
      <form onSubmit={submit} className="form-stack">
        {mode === "register" && <label>Full name<input required value={form.name} onChange={e=>setForm({...form,name:e.target.value})} placeholder="Your name"/></label>}
        <label>Email address<input type="email" required value={form.email} onChange={e=>setForm({...form,email:e.target.value})} placeholder="you@example.com"/></label>
        <label>Password<input type="password" minLength="8" required value={form.password} onChange={e=>setForm({...form,password:e.target.value})} placeholder="At least 8 characters"/></label>
        {error && <div className="alert">{error}</div>}
        <button className="btn primary full" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}</button>
      </form>
      <div className="auth-foot">{mode === "login" ? "New to HelpDesk?" : "Already have an account?"} <Link to={mode === "login" ? "/register" : "/login"}>{mode === "login" ? "Create an account" : "Sign in"}</Link></div>
    </div>
    <p className="auth-note">A simpler way to get the support you need.</p>
  </div>;
}

function Shell({ children }) {
  const { user, logout } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);
  const nav = [
    {to:"/", label:"Overview", icon:LayoutDashboard},
    {to:"/tickets", label:"Tickets", icon:Ticket},
    ...(user?.role === "customer" ? [{to:"/new-ticket",label:"Create ticket",icon:Plus}] : [])
  ];
  return <div className="app-shell">
    <aside className={`sidebar ${mobileOpen ? "mobile-open" : ""}`}>
      <div className="side-brand"><div className="brand-mark"><Headset size={21}/></div><span>helpdesk</span><button className="icon-btn mobile-close" onClick={()=>setMobileOpen(false)}><X size={18}/></button></div>
      <div className="side-label">WORKSPACE</div>
      <nav>{nav.map(item=><Link key={item.to} to={item.to} onClick={()=>setMobileOpen(false)} className="nav-link"><item.icon size={18}/>{item.label}</Link>)}</nav>
      <div className="sidebar-bottom"><div className="profile-mini"><div className="avatar">{user?.name?.charAt(0).toUpperCase()}</div><div className="profile-copy"><strong>{user?.name}</strong><span>{user?.role}</span></div><button className="icon-btn" title="Sign out" onClick={logout}><LogOut size={17}/></button></div></div>
    </aside>
    <main className="main-area">
      <header className="topbar"><button className="icon-btn mobile-menu" onClick={()=>setMobileOpen(true)}><Menu/></button><div className="crumb">Workspace <span>/</span> Support portal</div><div className="top-right"><span className="role-pill">{user?.role}</span><div className="top-avatar">{user?.name?.charAt(0).toUpperCase()}</div></div></header>
      <div className="page-content">{children}</div>
      <footer className="footer">HelpDesk Support Portal <span>·</span> Customer support made simpler</footer>
    </main>
  </div>;
}

function Status({status}) { return <span className={`status status-${(status||"open").toLowerCase().replace(" ","-")}`}><i/> {status}</span>; }
function Priority({priority}) { return <span className={`priority priority-${(priority||"medium").toLowerCase()}`}>{priority}</span>; }
function StatCard({label,value,icon:Icon,tone}) { return <div className="stat-card"><div className={`stat-icon ${tone}`}><Icon size={19}/></div><div><div className="stat-label">{label}</div><div className="stat-value">{value ?? "—"}</div></div></div>; }

function Dashboard() {
  const {user} = useAuth();
  const [stats,setStats] = useState(null);
  const [tickets,setTickets] = useState([]);
  const [error,setError] = useState("");
  useEffect(() => {
    Promise.all([api.get("/dashboard/stats"),api.get("/tickets")]).then(([s,t])=>{setStats(s.data);setTickets(t.data.tickets.slice(0,5));})
      .catch(err=>setError(err.response?.data?.message || "Unable to load dashboard."));
  },[]);
  return <Shell>
    <div className="page-heading"><div><div className="eyebrow">YOUR WORKSPACE</div><h1>Good to see you, {user?.name?.split(" ")[0]}</h1><p className="muted">{user?.role === "customer" ? "Here's an update on your support requests." : "Here's what's happening with support today."}</p></div>{user?.role === "customer" && <Link className="btn primary" to="/new-ticket"><Plus size={17}/> New ticket</Link>}</div>
    {error && <div className="alert">{error}</div>}
    <div className="stats-grid">
      <StatCard label="Total tickets" value={stats?.total} icon={Ticket} tone="blue"/>
      <StatCard label="Open" value={stats?.open} icon={CircleAlert} tone="orange"/>
      <StatCard label="In progress" value={stats?.inProgress} icon={Clock3} tone="purple"/>
      <StatCard label="Resolved" value={stats?.resolved} icon={CheckCircle2} tone="green"/>
      {user?.role === "admin" && <StatCard label="Support agents" value={stats?.agents} icon={UserRound} tone="blue"/>}
    </div>
    <section className="panel">
      <div className="panel-head"><div><h2>Recent tickets</h2><p className="muted">The latest activity in your workspace</p></div><Link to="/tickets" className="text-link">View all <ArrowUpRight size={15}/></Link></div>
      <TicketTable tickets={tickets} role={user?.role}/>
    </section>
    {user?.role === "admin" && <p className="helper-note">Admin note: create agent accounts through registration, then change their role to <code>agent</code> in the MongoDB users collection.</p>}
  </Shell>;
}

function TicketTable({tickets,role}) {
  if (!tickets.length) return <div className="empty"><div className="empty-icon"><Ticket/></div><strong>No tickets yet</strong><p>Your support requests will appear here.</p></div>;
  return <div className="table-wrap"><table><thead><tr><th>Ticket</th><th>Requester</th><th>Priority</th><th>Status</th><th>Updated</th><th></th></tr></thead><tbody>{tickets.map(t=><tr key={t._id}><td><Link className="ticket-title" to={`/tickets/${t._id}`}>{t.title}</Link><small>#{t._id.slice(-6).toUpperCase()}</small></td><td>{t.customer?.name || "—"}</td><td><Priority priority={t.priority}/></td><td><Status status={t.status}/></td><td>{new Date(t.updatedAt).toLocaleDateString()}</td><td><Link className="row-arrow" to={`/tickets/${t._id}`}><ArrowUpRight size={17}/></Link></td></tr>)}</tbody></table></div>;
}

function TicketsPage() {
  const {user} = useAuth();
  const [tickets,setTickets] = useState([]);
  const [search,setSearch] = useState("");
  const [error,setError] = useState("");
  useEffect(()=>{api.get("/tickets").then(({data})=>setTickets(data.tickets)).catch(err=>setError(err.response?.data?.message || "Could not load tickets."));},[]);
  const filtered=tickets.filter(t=>`${t.title} ${t._id} ${t.status}`.toLowerCase().includes(search.toLowerCase()));
  return <Shell><div className="page-heading"><div><div className="eyebrow">SUPPORT</div><h1>Tickets</h1><p className="muted">Track and manage support requests.</p></div>{user?.role==="customer" && <Link className="btn primary" to="/new-ticket"><Plus size={17}/> New ticket</Link>}</div>
    <section className="panel"><div className="list-toolbar"><div className="search-box"><Search size={17}/><input placeholder="Search tickets…" value={search} onChange={e=>setSearch(e.target.value)}/></div><span className="muted small">{filtered.length} tickets</span></div>{error&&<div className="alert">{error}</div>}<TicketTable tickets={filtered} role={user?.role}/></section>
  </Shell>;
}

function NewTicket() {
  const navigate=useNavigate();
  const [form,setForm]=useState({title:"",description:"",category:"General",priority:"Medium"});
  const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const submit=async e=>{e.preventDefault();setBusy(true);setError("");try{const {data}=await api.post("/tickets",form);navigate(`/tickets/${data.ticket._id}`);}catch(err){setError(err.response?.data?.message||"Could not create ticket.");}finally{setBusy(false);}};
  return <Shell><div className="page-heading"><div><div className="eyebrow">SUPPORT REQUEST</div><h1>Create a ticket</h1><p className="muted">Tell us what you need help with. Our team will take it from here.</p></div></div>
    <section className="panel form-panel"><form className="form-stack" onSubmit={submit}><label>Subject<input required maxLength="120" value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="Briefly describe the issue"/></label><label>Description<textarea required rows="6" maxLength="5000" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="Include details that will help us understand the issue…"/></label><div className="form-row"><label>Category<select value={form.category} onChange={e=>setForm({...form,category:e.target.value})}><option>General</option><option>Technical</option><option>Billing</option><option>Account</option></select></label><label>Priority<select value={form.priority} onChange={e=>setForm({...form,priority:e.target.value})}><option>Low</option><option>Medium</option><option>High</option><option>Urgent</option></select></label></div>{error&&<div className="alert">{error}</div>}<div className="form-actions"><Link className="btn secondary" to="/tickets">Cancel</Link><button className="btn primary" disabled={busy}>{busy?"Submitting…":"Submit ticket"}</button></div></form></section>
  </Shell>;
}

function TicketDetail() {
  const {id}=useParams(); const {user}=useAuth();
  const [ticket,setTicket]=useState(null); const [replies,setReplies]=useState([]);
  const [message,setMessage]=useState(""); const [error,setError]=useState(""); const [busy,setBusy]=useState(false);
  const load=()=>api.get(`/tickets/${id}`).then(({data})=>{setTicket(data.ticket);setReplies(data.replies);}).catch(err=>setError(err.response?.data?.message||"Could not load ticket."));
  useEffect(()=>{load();const socket=io(import.meta.env.VITE_SOCKET_URL||"http://localhost:5000");socket.emit("join-ticket",id);socket.on("new-reply",()=>load());return()=>socket.disconnect();},[id]);
  const send=async e=>{e.preventDefault();if(!message.trim())return;setBusy(true);try{await api.post(`/tickets/${id}/replies`,{message});setMessage("");await load();}catch(err){setError(err.response?.data?.message||"Reply could not be sent.");}finally{setBusy(false);}};
  const updateStatus=async status=>{try{await api.patch(`/tickets/${id}/status`,{status});await load();}catch(err){setError(err.response?.data?.message||"Status could not be updated.");}};
  if(error&&!ticket)return <Shell><div className="alert">{error}</div><Link to="/tickets" className="text-link">Back to tickets</Link></Shell>;
  if(!ticket)return <Shell><div className="loading">Loading ticket…</div></Shell>;
  return <Shell><div className="back-line"><Link to="/tickets">← Back to tickets</Link></div><div className="detail-heading"><div><div className="eyebrow">TICKET #{ticket._id.slice(-6).toUpperCase()}</div><h1>{ticket.title}</h1><div className="detail-meta"><Status status={ticket.status}/><Priority priority={ticket.priority}/><span>{ticket.category}</span><span>Opened {new Date(ticket.createdAt).toLocaleDateString()}</span></div></div>{user.role!=="customer"&&<select className="status-select" value={ticket.status} onChange={e=>updateStatus(e.target.value)}><option>Open</option><option>In Progress</option><option>Resolved</option><option>Closed</option></select>}</div>
    {error&&<div className="alert">{error}</div>}
    <div className="detail-grid"><section className="panel conversation"><div className="panel-head"><div><h2>Conversation</h2><p className="muted">Messages related to this support request</p></div><MessageSquare size={19} className="muted"/></div><div className="original-message"><div className="message-author"><div className="avatar">{ticket.customer?.name?.charAt(0)}</div><div><strong>{ticket.customer?.name}</strong><span>Customer · {new Date(ticket.createdAt).toLocaleString()}</span></div></div><p>{ticket.description}</p></div><div className="reply-list">{replies.map(r=><div className="reply-item" key={r._id}><div className="message-author"><div className="avatar">{r.sender?.name?.charAt(0)}</div><div><strong>{r.sender?.name}</strong><span>{r.sender?.role} · {new Date(r.createdAt).toLocaleString()}</span></div></div><p>{r.message}</p></div>)}</div><form className="reply-form" onSubmit={send}><textarea rows="3" value={message} onChange={e=>setMessage(e.target.value)} placeholder="Write a reply…" required/><div className="reply-actions"><span className="muted small">Be clear and courteous in your response.</span><button className="btn primary" disabled={busy||!message.trim()}>{busy?"Sending…":"Send reply"}</button></div></form></section>
    <aside className="panel ticket-info"><h3>Ticket details</h3><div className="info-row"><span>Requester</span><strong>{ticket.customer?.name}</strong></div><div className="info-row"><span>Assigned agent</span><strong>{ticket.assignedAgent?.name||"Not assigned"}</strong></div><div className="info-row"><span>Priority</span><Priority priority={ticket.priority}/></div><div className="info-row"><span>Category</span><strong>{ticket.category}</strong></div><div className="info-row"><span>Last updated</span><strong>{new Date(ticket.updatedAt).toLocaleDateString()}</strong></div></aside></div>
  </Shell>;
}

function AppRoutes() {
  return <Routes><Route path="/login" element={<AuthPage mode="login"/>}/><Route path="/register" element={<AuthPage mode="register"/>}/><Route path="/" element={<Protected><Dashboard/></Protected>}/><Route path="/tickets" element={<Protected><TicketsPage/></Protected>}/><Route path="/tickets/:id" element={<Protected><TicketDetail/></Protected>}/><Route path="/new-ticket" element={<Protected><NewTicket/></Protected>}/><Route path="*" element={<Navigate to="/" replace/>}/></Routes>;
}
export default function App(){return <AuthProvider><AppRoutes/></AuthProvider>;}
