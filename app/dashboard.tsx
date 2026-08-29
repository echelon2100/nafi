'use client';

import { FormEvent, useEffect, useMemo, useState } from 'react';

type Vehicle = { id: string; plate: string; make: string; model: string; year: number; mileage: number; color: string; status: string; min_price: number; general_note: string; created_by: string; created_at: string };
type Note = { id: string; vehicle_id: string; body: string; author: string; created_at: string };
type Issue = { id: string; vehicle_id: string; title: string; category: string; severity: string; status: string; note: string; author: string; created_at: string };
type Task = { id: string; vehicle_id: string; title: string; assignee: string; status: string; estimated_cost: number; note: string; author: string; created_at: string };
type Expense = { id: string; vehicle_id: string; title: string; category: string; amount: number; occurred_on: string; note: string; author: string; created_at: string };
type Data = { vehicles: Vehicle[]; notes: Note[]; issues: Issue[]; tasks: Task[]; expenses: Expense[] };
type Tab = 'notes' | 'tasks' | 'expenses';
type Modal = 'vehicle' | 'editVehicle' | 'note' | 'task' | 'expense' | null;
type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
type CurrentUser = { id: string; username: string; email: string; displayName: string; mustChangePassword: boolean };

const emptyData: Data = { vehicles: [], notes: [], issues: [], tasks: [], expenses: [] };
const labels: Record<Exclude<Modal, null>, string> = {
  vehicle: 'Yeni araç ekle', editVehicle: 'Araç bilgilerini düzenle', note: 'Araç notu ekle', task: 'Yapılacak iş ekle', expense: 'Araç masrafı ekle',
};

const vehicleColors = ['Beyaz', 'Siyah', 'Gri', 'Gümüş', 'Kırmızı', 'Mavi', 'Lacivert', 'Yeşil', 'Sarı', 'Turuncu', 'Kahverengi'];

export default function Dashboard() {
  const [data, setData] = useState<Data>(emptyData);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('notes');
  const [modal, setModal] = useState<Modal>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('Tümü');
  const [message, setMessage] = useState('');
  const [installEvent, setInstallEvent] = useState<InstallEvent | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const refresh = async () => {
    const response = await fetch('/api/data', { cache: 'no-store' });
    if (!response.ok) throw new Error('Kayıtlar yüklenemedi.');
    setData(await response.json() as Data);
  };

  useEffect(() => {
    const loadSession = async () => {
      try {
        const response = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!response.ok) { setCurrentUser(null); return; }
        const result = await response.json() as { user: CurrentUser };
        setCurrentUser(result.user);
        if (!result.user.mustChangePassword) await refresh();
      } catch { setCurrentUser(null); }
      finally { setAuthLoading(false); setLoading(false); }
    };
    loadSession();
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    const captureInstall = (event: Event) => { event.preventDefault(); setInstallEvent(event as InstallEvent); };
    window.addEventListener('beforeinstallprompt', captureInstall);
    return () => window.removeEventListener('beforeinstallprompt', captureInstall);
  }, []);

  const selected = data.vehicles.find((vehicle) => vehicle.id === selectedId) ?? null;
  const vehicleData = useMemo(() => ({
    notes: data.notes.filter((item) => item.vehicle_id === selectedId),
    issues: data.issues.filter((item) => item.vehicle_id === selectedId),
    tasks: data.tasks.filter((item) => item.vehicle_id === selectedId),
    expenses: data.expenses.filter((item) => item.vehicle_id === selectedId),
  }), [data, selectedId]);

  const filteredVehicles = data.vehicles.filter((vehicle) => {
    const matchesSearch = `${vehicle.plate} ${vehicle.make} ${vehicle.model}`.toLocaleLowerCase('tr-TR').includes(search.toLocaleLowerCase('tr-TR'));
    const matchesStatus = statusFilter === 'Tümü' || vehicle.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const send = async (payload: Record<string, unknown>) => {
    const response = await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
    const result = await response.json() as { error?: string; id?: string };
    if (response.status === 401) setCurrentUser(null);
    if (!response.ok) throw new Error(result.error || 'İşlem tamamlanamadı.');
    await refresh();
    return result;
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!modal) return;
    setSaving(true);
    const values = Object.fromEntries(new FormData(event.currentTarget).entries());
    try {
      let result;
      if (modal === 'vehicle') {
        result = await send({ action: 'addVehicle', ...values });
      } else if (modal === 'editVehicle') {
        result = await send({ action: 'updateVehicle', vehicleId: selectedId, ...values });
      } else {
        result = await send({ action: 'addEntry', kind: modal, vehicleId: selectedId, ...values });
      }
      if (modal === 'vehicle' && result.id) setSelectedId(result.id);
      setMessage(modal === 'editVehicle' ? 'Araç güncellendi.' : 'Kayıt başarıyla eklendi.');
      setModal(null);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'İşlem tamamlanamadı.');
    } finally {
      setSaving(false);
    }
  };

  const toggle = async (kind: 'task', id: string) => {
    try { await send({ action: 'toggleEntry', kind, id, vehicleId: selectedId }); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Güncellenemedi.'); }
  };

  const updateStatus = async (status: string) => {
    if (!selectedId) return;
    try { await send({ action: 'updateVehicleStatus', vehicleId: selectedId, status }); }
    catch (error) { setMessage(error instanceof Error ? error.message : 'Güncellenemedi.'); }
  };

  const removeVehicle = async () => {
    if (!selected || !confirm(`${selected.plate} plakalı araç ve bağlı tüm kayıtlar kaldırılsın mı?`)) return;
    try {
      await send({ action: 'deleteVehicle', vehicleId: selected.id });
      setSelectedId(null);
      setMessage('Araç kaldırıldı.');
    } catch (error) { setMessage(error instanceof Error ? error.message : 'Araç kaldırılamadı.'); }
  };

  const shareWhatsApp = (vehicle: Vehicle) => {
    const text = `*NAFİ OTOMOTİV - ARAÇ BİLGİSİ*\n\n` +
      `🚘 *Araç:* ${vehicle.make} ${vehicle.model} (${vehicle.year})\n` +
      `🔢 *Plaka:* ${vehicle.plate}\n` +
      `🎨 *Renk:* ${vehicle.color || 'Belirtilmedi'}\n` +
      `🛣️ *Kilometre:* ${formatNumber(vehicle.mileage)} km\n` +
      `🏷️ *En Dip Satış Fiyatı:* ${vehicle.min_price > 0 ? formatMoney(vehicle.min_price) : 'Belirtilmedi'}\n` +
      (vehicle.general_note ? `📝 *Not:* ${vehicle.general_note}\n` : '');

    const url = `https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`;
    window.open(url, '_blank');
  };

  const login = async (username: string, password: string) => {
    const response = await fetch('/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username, password }) });
    const result = await response.json().catch(() => ({ error: 'Sunucudan yanıt alınamadı. Bilgilerinizi kontrol edin.' })) as { user?: CurrentUser; error?: string };
    if (!response.ok || !result.user) throw new Error(result.error || 'Giriş yapılamadı.');
    setCurrentUser(result.user);
    if (!result.user.mustChangePassword) { setLoading(true); await refresh(); setLoading(false); }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    const response = await fetch('/api/auth/change-password', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ currentPassword, newPassword }) });
    const result = await response.json().catch(() => ({ error: 'Sunucudan yanıt alınamadı.' })) as { error?: string };
    if (!response.ok) throw new Error(result.error || 'Parola değiştirilemedi.');
    if (currentUser) setCurrentUser({ ...currentUser, mustChangePassword: false });
    setLoading(true); await refresh(); setLoading(false);
  };

  const logout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' }).catch(() => undefined);
    setCurrentUser(null); setData(emptyData); setSelectedId(null);
  };

  if (authLoading) return <div className="auth-splash"><div className="brand-mark">N</div><span>Güvenli oturum kontrol ediliyor…</span></div>;
  if (!currentUser) return <LoginScreen onLogin={login} />;
  if (currentUser.mustChangePassword) return <ChangePasswordScreen user={currentUser} onChange={changePassword} onLogout={logout} />;

  if (selected) {
    const total = vehicleData.expenses.reduce((sum, item) => sum + item.amount, 0);
    const openTasks = vehicleData.tasks.filter((item) => item.status !== 'Tamamlandı').length;
    return (
      <main className="app-shell detail-shell">
        <header className="detail-topbar">
          <button className="back-button" onClick={() => setSelectedId(null)} aria-label="Araçlara dön">‹</button>
          <div className="detail-brand">NAFİ OTOMOTİV</div>
          <div className="detail-actions">
            <button className="icon-action-btn" onClick={() => setModal('editVehicle')} title="Araç Bilgilerini Düzenle">✏️</button>
            <button className="icon-action-btn" onClick={() => shareWhatsApp(selected)} title="WhatsApp ile Paylaş">💬</button>
            <button className="icon-action-btn delete-btn" onClick={removeVehicle} title="Aracı kaldır">🗑</button>
          </div>
        </header>

        <section className="vehicle-hero">
          <div className="hero-line">
            <div className="plate-tr plate-large"><span className="plate-flag">TR</span><span className="plate-number">{selected.plate}</span></div>
            <select className={`status-select ${statusClass(selected.status)}`} value={selected.status} onChange={(event) => updateStatus(event.target.value)} aria-label="Araç durumu">
              <option>Yeni alındı</option><option>Hazır</option><option>Satıldı</option>
            </select>
          </div>
          <h1>{selected.make} {selected.model}</h1>
          <p>{selected.year} model <i /> {formatNumber(selected.mileage)} km <i /> <span className="color-inline"><span style={{ background: colorHex(selected.color) }} />{selected.color || 'Belirtilmedi'}</span></p>
          
          <div className="dip-price-card">
            <div className="dip-price-top">
              <span className="dip-price-label">🏷️ Patronun Belirlediği En Dip Fiyat (Pazarlık Sonu):</span>
              <button className="whatsapp-share-chip" onClick={() => shareWhatsApp(selected)}>💬 WhatsApp'ta Paylaş</button>
            </div>
            <strong className="dip-price-amount">{selected.min_price > 0 ? formatMoney(selected.min_price) : 'Belirtilmedi'}</strong>
          </div>

          {selected.general_note && (
            <div className="general-note">
              <strong>📝 Araç Notu / Ekspertiz Notu</strong>
              <p>{selected.general_note}</p>
            </div>
          )}
        </section>

        <section className="detail-summary">
          <article><span>Bekleyen Yapılacak İş</span><strong>{openTasks}</strong></article>
          <article className="total-expense"><span>Toplam Araç Gideri</span><strong>{formatMoney(total)}</strong></article>
        </section>

        <nav className="tabbar" aria-label="Araç bölümleri">
          <TabButton active={tab === 'notes'} count={vehicleData.notes.length} onClick={() => setTab('notes')}>Notlar</TabButton>
          <TabButton active={tab === 'tasks'} count={vehicleData.tasks.length} onClick={() => setTab('tasks')}>Yapılacaklar</TabButton>
          <TabButton active={tab === 'expenses'} count={vehicleData.expenses.length} onClick={() => setTab('expenses')}>Araç Giderleri</TabButton>
        </nav>

        <section className="records">
          <div className="records-heading">
            <div><p>{tabTitle(tab)}</p><span>{tabSubtitle(tab)}</span></div>
            <button className="small-add" onClick={() => setModal(tab.slice(0, -1) as Modal)}>＋ Ekle</button>
          </div>
          {tab === 'notes' && <Notes items={vehicleData.notes} />}
          {tab === 'tasks' && <Tasks items={vehicleData.tasks} onToggle={(id) => toggle('task', id)} />}
          {tab === 'expenses' && <Expenses items={vehicleData.expenses} />}
        </section>

        {modal && <EntryModal type={modal} vehicle={selected} saving={saving} onClose={() => setModal(null)} onSubmit={submit} />}
        {message && <Toast message={message} onClose={() => setMessage('')} />}
      </main>
    );
  }

  const totalExpenses = data.expenses.reduce((sum, item) => sum + item.amount, 0);
  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand-mark" aria-hidden="true">N</div>
        <div className="brand-copy"><span>NAFİ OTOMOTİV</span><small>Araç Yönetim Sistemi</small></div>
        {installEvent && <button className="install-button" onClick={async () => { await installEvent.prompt(); const choice = await installEvent.userChoice; if (choice.outcome === 'accepted') setInstallEvent(null); }}>↓ Kur</button>}
        
        <div className="account-actions">
          <div className="user-badge" title={currentUser.displayName}>
            <b>{initials(currentUser.displayName)}</b>
            <div className="user-info">
              <span className="user-name">{currentUser.displayName}</span>
              <small className="user-role">Ekip Üyesi</small>
            </div>
          </div>
          <button className="logout-button" onClick={logout} title="Güvenli Çıkış Yap">
            <span className="logout-icon" aria-hidden="true">🚪</span>
            <span className="logout-text">Çıkış yap</span>
          </button>
        </div>
      </header>

      <section className="page-heading">
        <div><p className="eyebrow">{today()}</p><h1>Araçlar</h1><p className="subtitle">Patron yokken en dip pazarlık fiyatlarını ve yapılacak işleri anında görün.</p></div>
        <button className="primary-button" onClick={() => setModal('vehicle')}><span>＋</span> Araç ekle</button>
      </section>

      <section className="summary-grid" aria-label="Araç özeti">
        <article><strong>{data.vehicles.length}</strong><span>Kayıtlı Araç</span></article>
        <article><strong>{formatMoney(totalExpenses)}</strong><span>Toplam Masraf</span></article>
      </section>

      <label className="search-box">
        <span aria-hidden="true">⌕</span>
        <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Plaka, marka veya model ara..." />
      </label>

      {/* Quick Status Filter Tabs */}
      <div className="filter-chips">
        {['Tümü', 'Hazır', 'Yeni alındı', 'Satıldı'].map((status) => (
          <button
            key={status}
            className={`filter-chip ${statusFilter === status ? 'active' : ''}`}
            onClick={() => setStatusFilter(status)}
          >
            {status}
          </button>
        ))}
      </div>

      <div className="section-title">
        <h2>Araç Listesi</h2>
        <span>{filteredVehicles.length} araç listelendi</span>
      </div>

      {loading ? <LoadingCards /> : filteredVehicles.length ? (
        <section className="vehicle-list">
          {filteredVehicles.map((vehicle) => {
            const tasks = data.tasks.filter((item) => item.vehicle_id === vehicle.id && item.status !== 'Tamamlandı').length;
            const expense = data.expenses.filter((item) => item.vehicle_id === vehicle.id).reduce((sum, item) => sum + item.amount, 0);
            return (
              <div className="vehicle-card" key={vehicle.id}>
                <div className="vehicle-card-top" onClick={() => { setSelectedId(vehicle.id); setTab('notes'); }}>
                  <div className="plate-tr"><span className="plate-flag">TR</span><span className="plate-number">{vehicle.plate}</span></div>
                  <span className={`status ${statusClass(vehicle.status)}`}>{vehicle.status}</span>
                </div>

                <div onClick={() => { setSelectedId(vehicle.id); setTab('notes'); }}>
                  <h3>{vehicle.make} {vehicle.model}</h3>
                  <p>📅 {vehicle.year} model • 🛣️ {formatNumber(vehicle.mileage)} km</p>
                  
                  <div className="vehicle-color">
                    <span style={{ background: colorHex(vehicle.color) }} />
                    {vehicle.color || 'Belirtilmedi'}
                  </div>

                  {/* Prominently Highlighted En Dip Satış Fiyatı */}
                  <div className="vehicle-dip-price">
                    <span className="dip-title">🏷️ En Dip Satış Fiyatı:</span>
                    <strong className="dip-amount">{vehicle.min_price > 0 ? formatMoney(vehicle.min_price) : 'Belirtilmedi'}</strong>
                  </div>

                  {vehicle.general_note && (
                    <div className="vehicle-note-preview">
                      <span className="note-preview-title">📝 Araç / Ekspertiz Notu:</span>
                      <p>{vehicle.general_note}</p>
                    </div>
                  )}
                </div>

                <div className="vehicle-card-actions">
                  <div className="vehicle-stats" onClick={() => { setSelectedId(vehicle.id); setTab('tasks'); }}>
                    <span className="task-count-badge">
                      <b>{tasks}</b> Yapılacak İş
                    </span>
                    <span className="expense">
                      <b>{formatMoney(expense)}</b> Masraf
                    </span>
                  </div>
                  <button className="whatsapp-card-btn" onClick={(e) => { e.stopPropagation(); shareWhatsApp(vehicle); }} title="WhatsApp ile Paylaş">
                    💬 WhatsApp
                  </button>
                </div>
                <span className="card-arrow" onClick={() => { setSelectedId(vehicle.id); setTab('notes'); }} aria-hidden="true">›</span>
              </div>
            );
          })}
        </section>
      ) : (
        <section className="empty-state">
          <div className="empty-symbol">N</div>
          <h2>{search || statusFilter !== 'Tümü' ? 'Araç bulunamadı' : 'İlk aracınızı ekleyin'}</h2>
          <p>{search || statusFilter !== 'Tümü' ? 'Arama ifadesini veya filtreyi değiştirerek tekrar deneyin.' : 'Plaka, renk ve en dip satış fiyatını girerek yönetmeye başlayın.'}</p>
          {!search && statusFilter === 'Tümü' && <button className="primary-button" onClick={() => setModal('vehicle')}>＋ Araç ekle</button>}
        </section>
      )}

      {modal && <EntryModal type={modal} vehicle={selected} saving={saving} onClose={() => setModal(null)} onSubmit={submit} />}
      {message && <Toast message={message} onClose={() => setMessage('')} />}
    </main>
  );
}

function LoginScreen({ onLogin }: { onLogin: (username: string, password: string) => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('');
    const values = new FormData(event.currentTarget);
    try { await onLogin(String(values.get('username') || ''), String(values.get('password') || '')); }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'Giriş yapılamadı.'); }
    finally { setBusy(false); }
  };
  return <main className="auth-page"><section className="auth-card"><div className="auth-brand"><div className="brand-mark">N</div><div><strong>NAFİ OTOMOTİV</strong><span>Araç Yönetim Sistemi</span></div></div><div className="auth-copy"><p>EKİP GİRİŞİ</p><h1>Tekrar hoş geldiniz.</h1><span>Araç dip fiyatları ve masrafları görmek için kullanıcı bilgilerinizle giriş yapın.</span></div><form onSubmit={submitLogin}><Field label="Kullanıcı adı"><input name="username" autoCapitalize="none" autoComplete="username" placeholder="Kullanıcı adınız" required autoFocus /></Field><Field label="Parola"><input name="password" type="password" autoComplete="current-password" placeholder="Parolanız" required /></Field>{error && <div className="auth-error">{error}</div>}<button className="submit-button" disabled={busy}>{busy ? 'Kontrol ediliyor…' : 'Giriş yap'}</button></form><footer><span className="lock-dot">✓</span><div><strong>Güvenli Ekip Alanı</strong><p>Yalnızca yetkili Nafi Otomotiv çalışanları giriş yapabilir.</p></div></footer></section></main>;
}

function ChangePasswordScreen({ user, onChange, onLogout }: { user: CurrentUser; onChange: (currentPassword: string, newPassword: string) => Promise<void>; onLogout: () => Promise<void> }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const submitChange = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError('');
    const values = new FormData(event.currentTarget);
    const next = String(values.get('newPassword') || '');
    if (next !== String(values.get('repeatPassword') || '')) { setError('Yeni parolalar birbiriyle eşleşmiyor.'); setBusy(false); return; }
    try { await onChange(String(values.get('currentPassword') || ''), next); }
    catch (problem) { setError(problem instanceof Error ? problem.message : 'Parola değiştirilemedi.'); }
    finally { setBusy(false); }
  };
  return <main className="auth-page"><section className="auth-card"><div className="auth-brand"><div className="brand-mark">N</div><div><strong>NAFİ OTOMOTİV</strong><span>İlk Giriş Güvenliği</span></div></div><div className="auth-copy"><p>MERHABA, {user.displayName.toLocaleUpperCase('tr-TR')}</p><h1>Kendi parolanızı oluşturun.</h1><span>Geçici parolanız yalnızca ilk giriş içindir. Yeni parolanız en az 10 karakter olmalı.</span></div><form onSubmit={submitChange}><Field label="Geçici parola"><input name="currentPassword" type="password" autoComplete="current-password" required autoFocus /></Field><Field label="Yeni parola"><input name="newPassword" type="password" autoComplete="new-password" minLength={10} required /></Field><Field label="Yeni parola tekrar"><input name="repeatPassword" type="password" autoComplete="new-password" minLength={10} required /></Field>{error && <div className="auth-error">{error}</div>}<button className="submit-button" disabled={busy}>{busy ? 'Kaydediliyor…' : 'Parolayı kaydet ve devam et'}</button><button type="button" className="text-button" onClick={onLogout}>Farklı kullanıcıyla giriş yap</button></form></section></main>;
}

function TabButton({ active, count, onClick, children }: { active: boolean; count: number; onClick: () => void; children: React.ReactNode }) {
  return <button className={active ? 'active' : ''} onClick={onClick}>{children}<b>{count}</b></button>;
}

function Notes({ items }: { items: Note[] }) {
  if (!items.length) return <EmptyRecord text="Bu araç için henüz not eklenmedi." />;
  return <div className="record-list">{items.map((item) => <article className="record-card note-card" key={item.id}><p>{item.body}</p><RecordMeta author={item.author} date={item.created_at} /></article>)}</div>;
}

function Tasks({ items, onToggle }: { items: Task[]; onToggle: (id: string) => void }) {
  if (!items.length) return <EmptyRecord text="Bu araç için yapılacak iş bulunmuyor." />;
  return <div className="record-list">{items.map((item) => <article className={`record-card ${item.status === 'Tamamlandı' ? 'record-done' : ''}`} key={item.id}><div className="record-title"><button className="check-button" onClick={() => onToggle(item.id)}>{item.status === 'Tamamlandı' ? '✓' : ''}</button><div><h3>{item.title}</h3><div className="record-tags"><span>Sorumlu: {item.assignee}</span>{item.estimated_cost > 0 && <span>Tahmini: {formatMoney(item.estimated_cost)}</span>}</div></div></div>{item.note && <p>{item.note}</p>}<RecordMeta author={item.author} date={item.created_at} /></article>)}</div>;
}

function Expenses({ items }: { items: Expense[] }) {
  if (!items.length) return <EmptyRecord text="Bu araç için henüz masraf/gider girilmedi." />;
  return <div className="record-list">{items.map((item) => <article className="record-card expense-card" key={item.id}><div><span className="expense-icon">₺</span><div><h3>{item.title}</h3><span>{item.category} • {formatDate(item.occurred_on)}</span></div><strong>{formatMoney(item.amount)}</strong></div>{item.note && <p>{item.note}</p>}<RecordMeta author={item.author} date={item.created_at} /></article>)}</div>;
}

function RecordMeta({ author, date }: { author: string; date: string }) {
  return <small><span>{initials(author)}</span>{author} • {formatDate(date)}</small>;
}

function EmptyRecord({ text }: { text: string }) {
  return <div className="empty-record"><span>＋</span><p>{text}</p></div>;
}

function EntryModal({ type, vehicle, saving, onClose, onSubmit }: { type: Exclude<Modal, null>; vehicle?: Vehicle | null; saving: boolean; onClose: () => void; onSubmit: (event: FormEvent<HTMLFormElement>) => void }) {
  const [selectedColor, setSelectedColor] = useState(vehicle?.color || 'Beyaz');

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal-sheet">
        <div className="sheet-handle" />
        <header>
          <div>
            <p>NAFİ OTOMOTİV</p>
            <h2>{labels[type]}</h2>
          </div>
          <button type="button" onClick={onClose} aria-label="Kapat">×</button>
        </header>

        <form onSubmit={onSubmit}>
          {(type === 'vehicle' || type === 'editVehicle') && (
            <>
              <Field label="Plaka"><input name="plate" defaultValue={vehicle?.plate || ''} placeholder="34 ABC 123" required autoFocus /></Field>
              <div className="form-row">
                <Field label="Marka"><input name="make" defaultValue={vehicle?.make || ''} placeholder="Renault" required /></Field>
                <Field label="Model"><input name="model" defaultValue={vehicle?.model || ''} placeholder="Clio 1.0 TCe" required /></Field>
              </div>
              <div className="form-row">
                <Field label="Model yılı"><input name="year" type="number" min="1950" max="2100" defaultValue={vehicle?.year || new Date().getFullYear()} placeholder="2021" required /></Field>
                <Field label="Kilometre"><input name="mileage" type="number" min="0" defaultValue={vehicle?.mileage || ''} placeholder="82450" required /></Field>
              </div>

              {/* Prominent Minimum Bottom Price Input */}
              <div className="dip-price-field">
                <Field label="🏷️ En Dip Satış Fiyatı (₺)">
                  <span className="field-hint">Patron yokken müşteriye verilebilecek son pazarlık fiyatı</span>
                  <input name="minPrice" type="number" min="0" defaultValue={vehicle?.min_price || ''} placeholder="Örn: 850000" />
                </Field>
              </div>

              {/* Visual Vehicle Color Selector */}
              <div className="form-field-group">
                <label className="form-field-label">
                  <span>Araç Rengi</span>
                  <span className="selected-color-text">Seçilen: <b>{selectedColor}</b></span>
                </label>
                <input type="hidden" name="color" value={selectedColor} />
                <div className="color-swatch-grid">
                  {vehicleColors.map((color) => {
                    const isSelected = selectedColor === color;
                    return (
                      <button
                        type="button"
                        key={color}
                        className={`color-swatch-chip ${isSelected ? 'active' : ''}`}
                        onClick={() => setSelectedColor(color)}
                      >
                        <span className="swatch-dot" style={{ background: colorHex(color) }} />
                        <span className="swatch-name">{color}</span>
                        {isSelected && <span className="swatch-check">✓</span>}
                      </button>
                    );
                  })}
                </div>
              </div>

              <Field label="Araç Durumu">
                <select name="status" defaultValue={vehicle?.status || 'Yeni alındı'}>
                  <option>Yeni alındı</option>
                  <option>Hazır</option>
                  <option>Satıldı</option>
                </select>
              </Field>

              <Field label="📝 Araç Notu / Ekspertiz Notu" optional>
                <textarea
                  name="generalNote"
                  defaultValue={vehicle?.general_note || ''}
                  placeholder="Örn: Sol çamurluk lokal boyalı, klima gazı basılacak..."
                  rows={3}
                />
              </Field>
            </>
          )}

          {type === 'note' && <Field label="Not"><textarea name="body" placeholder="Araçla ilgili notunuzu yazın..." required autoFocus /></Field>}
          
          {type === 'task' && (
            <>
              <Field label="Yapılacak iş açıklaması"><input name="title" placeholder="Örn. Klima gazı dolumu" required autoFocus /></Field>
              <div className="form-row">
                <Field label="Sorumlu çalışan"><input name="assignee" placeholder="Çalışan adı (Örn: Taner)" /></Field>
                <Field label="Tahmini bütçe (₺)" optional><input name="estimatedCost" type="number" min="0" placeholder="0" /></Field>
              </div>
              <Field label="Not / Açıklama" optional><textarea name="note" placeholder="İşle ilgili kısa not..." /></Field>
            </>
          )}

          {type === 'expense' && (
            <>
              <Field label="Masraf / Gider açıklaması"><input name="title" placeholder="Örn. Klima gazı yaptırıldı" required autoFocus /></Field>
              <div className="form-row">
                <Field label="Harcanan Tutar (₺)"><input name="amount" type="number" min="1" placeholder="750" required /></Field>
                <Field label="Kategori">
                  <select name="category">
                    <option>Bakım / Mekanik</option>
                    <option>Kaporta / Boya</option>
                    <option>Yedek Parça</option>
                    <option>İşçilik</option>
                    <option>Ekspertiz / Noter</option>
                    <option>Diğer</option>
                  </select>
                </Field>
              </div>
              <Field label="Tarih"><input name="occurredOn" type="date" defaultValue={new Date().toISOString().slice(0, 10)} required /></Field>
              <Field label="Ek Not" optional><textarea name="note" placeholder="Harca hakkındaki ayrıntı..." /></Field>
            </>
          )}

          <button className="submit-button" disabled={saving}>{saving ? 'Kaydediliyor…' : 'Kaydet'}</button>
        </form>
      </section>
    </div>
  );
}

function Field({ label, optional, children }: { label: string; optional?: boolean; children: React.ReactNode }) {
  return <label className="form-field"><span>{label}{optional && <em>İsteğe bağlı</em>}</span>{children}</label>;
}

function Toast({ message, onClose }: { message: string; onClose: () => void }) {
  useEffect(() => { const timer = setTimeout(onClose, 3200); return () => clearTimeout(timer); }, [onClose]);
  return <button className="toast" onClick={onClose}>{message}<span>×</span></button>;
}

function LoadingCards() {
  return <div className="loading-list"><i /><i /><i /></div>;
}

function formatMoney(value: number) { return `${new Intl.NumberFormat('tr-TR').format(value)} ₺`; }
function formatNumber(value: number) { return new Intl.NumberFormat('tr-TR').format(value); }
function formatDate(value: string) { return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(value)); }
function today() { return new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'long', weekday: 'long' }).format(new Date()); }
function initials(name: string) { return name.split(/[\s@.]+/).filter(Boolean).slice(0, 2).map((part) => part[0].toLocaleUpperCase('tr-TR')).join(''); }
function statusClass(status: string) { return status === 'Hazır' ? 'status-ready' : status === 'Satıldı' ? 'status-sold' : 'status-new'; }
function colorHex(color: string) {
  return ({
    Beyaz: '#ffffff',
    Siyah: '#171717',
    Gri: '#8b9491',
    Gümüş: '#c9d0cf',
    Kırmızı: '#c83d32',
    Mavi: '#2f72c9',
    Lacivert: '#1e3f72',
    Yeşil: '#3f8b56',
    Sarı: '#e7c73e',
    Turuncu: '#df7b2d',
    Kahverengi: '#7b573f',
  } as Record<string, string>)[color] || '#d8ded9';
}
function tabTitle(tab: Tab) { return ({ notes: 'Araç Notları', tasks: 'Yapılacak İşler', expenses: 'Araç Giderleri / Masraflar' })[tab]; }
function tabSubtitle(tab: Tab) { return ({ notes: 'Araçla ilgili genel notlar', tasks: 'Tamamlanmayı bekleyen işlemler', expenses: 'Araca yapılan tüm harcamalar' })[tab]; }
