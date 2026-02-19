import React, { useState, useEffect } from 'react';
import { 
  LayoutDashboard, 
  Plus, 
  Search, 
  Clock, 
  AlertCircle, 
  FileText, 
  ExternalLink, 
  ChevronRight, 
  CheckCircle2, 
  XCircle,
  Mail,
  Calendar,
  ShieldCheck,
  Database,
  BookOpen,
  Trash2,
  Edit2
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Client, ClientDetail, LogoAsset, Product } from './types';

const STATUS_LABELS = {
  pending: { label: '未着手', color: 'bg-slate-100 text-slate-600' },
  collecting: { label: '回収中', color: 'bg-blue-100 text-blue-600' },
  confirmed: { label: '確認済み', color: 'bg-emerald-100 text-emerald-600' },
  rejected: { label: '再提出', color: 'bg-rose-100 text-rose-600' },
};

const AGREEMENT_LABELS = {
  internal_form: '自社フォーム',
  client_form: 'クライアントフォーム',
  email_proof: 'メール証憑',
};

const INTERVIEW_STATUS_LABELS = {
  none: { label: '対象外', color: 'bg-slate-100 text-slate-400' },
  negotiating: { label: '交渉中', color: 'bg-amber-100 text-amber-600' },
  scheduled: { label: '取材日決定', color: 'bg-blue-100 text-blue-600' },
  published: { label: '公開済み', color: 'bg-purple-100 text-purple-600' },
  reported: { label: '報告済み', color: 'bg-emerald-100 text-emerald-600' },
};

export default function App() {
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedClientId, setSelectedClientId] = useState<number | null>(null);
  const [clientDetail, setClientDetail] = useState<ClientDetail | null>(null);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const [isEditingClient, setIsEditingClient] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [reminderDraft, setReminderDraft] = useState<string | null>(null);
  const [isGeneratingReminder, setIsGeneratingReminder] = useState(false);
  const [availableProducts, setAvailableProducts] = useState<Product[]>([]);

  useEffect(() => {
    fetchClients();
    fetchAvailableProducts();
  }, []);

  const fetchAvailableProducts = async () => {
    const res = await fetch('/api/products');
    const data = await res.json();
    setAvailableProducts(data);
  };

  const generateReminder = async () => {
    if (!clientDetail) return;
    setIsGeneratingReminder(true);
    try {
      const res = await fetch('/api/generate-reminder', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          clientName: clientDetail.name, 
          contactPerson: clientDetail.contact_person,
          status: STATUS_LABELS[clientDetail.status].label
        }),
      });
      const data = await res.json();
      setReminderDraft(data.draft);
    } catch (error) {
      console.error(error);
    } finally {
      setIsGeneratingReminder(false);
    }
  };

  useEffect(() => {
    if (selectedClientId) {
      fetchClientDetail(selectedClientId);
    } else {
      setClientDetail(null);
    }
  }, [selectedClientId]);

  const fetchClients = async () => {
    const res = await fetch('/api/clients');
    const data = await res.json();
    setClients(data);
  };

  const fetchClientDetail = async (id: number) => {
    const res = await fetch(`/api/clients/${id}`);
    const data = await res.json();
    setClientDetail(data);
  };

  const updateClientStatus = async (id: number, status: string) => {
    await fetch(`/api/clients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status }),
    });
    fetchClients();
    if (selectedClientId === id) fetchClientDetail(id);
  };

  const updateInterviewStatus = async (id: number, interview_status: string) => {
    await fetch(`/api/clients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ interview_status }),
    });
    fetchClients();
    if (selectedClientId === id) fetchClientDetail(id);
  };

  const updateClient = async (id: number, data: Partial<Client>) => {
    await fetch(`/api/clients/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    fetchClients();
    if (selectedClientId === id) fetchClientDetail(id);
    setIsEditingClient(false);
  };

  const addProductToClient = async (productId: number) => {
    if (!selectedClientId) return;
    await fetch(`/api/clients/${selectedClientId}/products`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ product_id: productId }),
    });
    fetchClientDetail(selectedClientId);
  };

  const removeProductFromClient = async (productId: number) => {
    if (!selectedClientId) return;
    await fetch(`/api/clients/${selectedClientId}/products/${productId}`, {
      method: 'DELETE',
    });
    fetchClientDetail(selectedClientId);
  };

  const filteredClients = clients.filter(c => 
    c.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
    (c.contact_person?.toLowerCase() || '').includes(searchTerm.toLowerCase())
  );

  const getDaysUntilExpiry = (dateStr: string | null | undefined) => {
    if (!dateStr) return null;
    const expiry = new Date(dateStr);
    const today = new Date();
    const diff = expiry.getTime() - today.getTime();
    return Math.ceil(diff / (1000 * 3600 * 24));
  };

  return (
    <div className="min-h-screen bg-[#f5f5f5] text-slate-900 font-sans">
      {/* Sidebar */}
      <aside className="fixed left-0 top-0 h-full w-64 bg-white border-r border-slate-200 p-6 z-20">
        <div className="flex items-center gap-2 mb-10">
          <div className="w-8 h-8 bg-slate-900 rounded-lg flex items-center justify-center">
            <Database className="w-5 h-5 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">LogoVault</h1>
        </div>

        <nav className="space-y-1">
          <button 
            onClick={() => setSelectedClientId(null)}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-colors ${!selectedClientId ? 'bg-slate-900 text-white' : 'text-slate-500 hover:bg-slate-50'}`}
          >
            <LayoutDashboard className="w-4 h-4" />
            ダッシュボード
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-50">
            <Clock className="w-4 h-4" />
            リマインド管理
          </button>
          <button className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-slate-500 hover:bg-slate-50">
            <AlertCircle className="w-4 h-4" />
            期限アラート
          </button>
        </nav>

        <div className="absolute bottom-6 left-6 right-6">
          <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
            <p className="text-xs text-slate-400 mb-1 uppercase tracking-wider font-semibold">System Status</p>
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse" />
              <span className="text-sm font-medium">Connected</span>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="ml-64 p-10">
        {!selectedClientId ? (
          <motion.div 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className="max-w-6xl mx-auto"
          >
            <div className="flex items-center justify-between mb-8">
              <div>
                <h2 className="text-3xl font-bold tracking-tight mb-1">クライアント一覧</h2>
                <p className="text-slate-500">ロゴ回収状況と利用期限を一元管理します。</p>
              </div>
              <button 
                onClick={() => setIsAddingClient(true)}
                className="flex items-center gap-2 bg-slate-900 text-white px-5 py-2.5 rounded-xl font-medium hover:bg-slate-800 transition-all shadow-sm"
              >
                <Plus className="w-4 h-4" />
                新規追加
              </button>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-4 gap-6 mb-10">
              {[
                { label: '総クライアント', value: clients.length, icon: Database, color: 'text-slate-600' },
                { label: '回収待ち', value: clients.filter(c => c.status === 'pending').length, icon: Clock, color: 'text-blue-600' },
                { label: '期限間近', value: clients.filter(c => {
                  const days = getDaysUntilExpiry(c.expiry_date);
                  return days !== null && days <= 30 && days > 0;
                }).length, icon: AlertCircle, color: 'text-amber-600' },
                { label: '完了', value: clients.filter(c => c.status === 'confirmed').length, icon: CheckCircle2, color: 'text-emerald-600' },
              ].map((stat, i) => (
                <div key={i} className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <stat.icon className={`w-5 h-5 ${stat.color}`} />
                  </div>
                  <p className="text-sm text-slate-500 font-medium mb-1">{stat.label}</p>
                  <p className="text-2xl font-bold">{stat.value}</p>
                </div>
              ))}
            </div>

            {/* Search & Table */}
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
              <div className="p-4 border-bottom border-slate-100 bg-slate-50/50 flex items-center gap-3">
                <Search className="w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="クライアント名、担当者で検索..." 
                  className="bg-transparent border-none focus:ring-0 text-sm w-full"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-slate-50 text-slate-400 text-[11px] uppercase tracking-wider font-bold">
                    <th className="px-6 py-4">クライアント名</th>
                    <th className="px-6 py-4">ロゴ状況</th>
                    <th className="px-6 py-4">取材状況</th>
                    <th className="px-6 py-4">最終やり取り</th>
                    <th className="px-6 py-4"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredClients.map((client) => {
                    const days = getDaysUntilExpiry(client.expiry_date);
                    return (
                      <tr 
                        key={client.id} 
                        className="hover:bg-slate-50 transition-colors cursor-pointer group"
                        onClick={() => setSelectedClientId(client.id)}
                      >
                        <td className="px-6 py-4">
                          <div className="font-semibold text-slate-900">{client.name}</div>
                          <div className="text-[10px] text-slate-400 flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" />
                            担当: {client.internal_responsible || '未設定'}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-col gap-1">
                            <span className={`w-fit px-2 py-0.5 rounded-full text-[10px] font-bold ${STATUS_LABELS[client.status].color}`}>
                              {STATUS_LABELS[client.status].label}
                            </span>
                            {client.alerts && client.alerts.length > 0 && (
                              <div className="flex items-center gap-1 text-rose-500">
                                <AlertCircle className="w-3 h-3" />
                                <span className="text-[9px] font-bold">{client.alerts.length}件の不備</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${INTERVIEW_STATUS_LABELS[client.interview_status].color}`}>
                            {INTERVIEW_STATUS_LABELS[client.interview_status].label}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-xs font-medium text-slate-600">
                            {client.last_interaction_date || '未記録'}
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-900 transition-colors" />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </motion.div>
        ) : (
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            className="max-w-5xl mx-auto"
          >
            <button 
              onClick={() => setSelectedClientId(null)}
              className="flex items-center gap-2 text-slate-400 hover:text-slate-900 mb-6 transition-colors text-sm font-medium"
            >
              <ChevronRight className="w-4 h-4 rotate-180" />
              一覧に戻る
            </button>

            {clientDetail && (
              <div className="grid grid-cols-3 gap-8">
                <div className="col-span-2 space-y-8">
                  {/* Header */}
                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-start justify-between mb-6">
                      <div>
                        <h2 className="text-3xl font-bold tracking-tight mb-2">{clientDetail.name}</h2>
                        <div className="flex flex-wrap items-center gap-4 text-slate-500 text-sm">
                          <div className="flex items-center gap-1.5">
                            <Mail className="w-4 h-4" />
                            {clientDetail.email || 'メール未登録'}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <ShieldCheck className="w-4 h-4" />
                            自社担当: {clientDetail.internal_responsible || '未設定'}
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Clock className="w-4 h-4" />
                            やり取り: {clientDetail.interaction_start_date || '-'} 〜 {clientDetail.last_interaction_date || '-'}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-col gap-2 items-end">
                        <button 
                          onClick={() => setIsEditingClient(true)}
                          className="flex items-center gap-2 text-xs font-bold text-slate-400 hover:text-slate-900 transition-colors mb-2"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                          編集
                        </button>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">ロゴ</span>
                          <select 
                            value={clientDetail.status}
                            onChange={(e) => updateClientStatus(clientDetail.id, e.target.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border-none focus:ring-0 cursor-pointer ${STATUS_LABELS[clientDetail.status].color}`}
                          >
                            {Object.entries(STATUS_LABELS).map(([val, { label }]) => (
                              <option key={val} value={val}>{label}</option>
                            ))}
                          </select>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-bold text-slate-400 uppercase">取材</span>
                          <select 
                            value={clientDetail.interview_status}
                            onChange={(e) => updateInterviewStatus(clientDetail.id, e.target.value)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border-none focus:ring-0 cursor-pointer ${INTERVIEW_STATUS_LABELS[clientDetail.interview_status].color}`}
                          >
                            {Object.entries(INTERVIEW_STATUS_LABELS).map(([val, { label }]) => (
                              <option key={val} value={val}>{label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <button 
                        onClick={generateReminder}
                        disabled={isGeneratingReminder}
                        className="flex items-center justify-center gap-2 bg-slate-50 text-slate-600 py-3 rounded-2xl text-sm font-bold hover:bg-slate-100 transition-colors disabled:opacity-50"
                      >
                        <Mail className="w-4 h-4" />
                        {isGeneratingReminder ? '生成中...' : 'リマインドメール作成'}
                      </button>
                      <button className="flex items-center justify-center gap-2 bg-slate-50 text-slate-600 py-3 rounded-2xl text-sm font-bold hover:bg-slate-100 transition-colors">
                        <FileText className="w-4 h-4" />
                        同意書を確認
                      </button>
                    </div>
                  </div>

                  {/* Alerts Section */}
                  {clientDetail.alerts && clientDetail.alerts.length > 0 && (
                    <div className="bg-rose-50 p-6 rounded-3xl border border-rose-100">
                      <h4 className="text-sm font-bold text-rose-900 flex items-center gap-2 mb-3">
                        <AlertCircle className="w-4 h-4" />
                        未確認事項アラート
                      </h4>
                      <ul className="space-y-2">
                        {clientDetail.alerts.map((alert, idx) => (
                          <li key={idx} className="text-xs text-rose-600 flex items-center gap-2">
                            <div className="w-1 h-1 bg-rose-400 rounded-full" />
                            {alert}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {/* Reminder Draft Result */}
                  <AnimatePresence>
                    {reminderDraft && (
                      <motion.div 
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        className="bg-blue-50 p-6 rounded-3xl border border-blue-100 overflow-hidden"
                      >
                        <div className="flex items-center justify-between mb-4">
                          <h4 className="text-sm font-bold text-blue-900 flex items-center gap-2">
                            <Mail className="w-4 h-4" />
                            AI生成リマインドメール案
                          </h4>
                          <button 
                            onClick={() => setReminderDraft(null)}
                            className="text-xs font-bold text-blue-400 hover:text-blue-900"
                          >
                            閉じる
                          </button>
                        </div>
                        <div className="bg-white p-4 rounded-xl border border-blue-100 text-sm text-slate-700 whitespace-pre-wrap font-mono">
                          {reminderDraft}
                        </div>
                        <button 
                          onClick={() => {
                            navigator.clipboard.writeText(reminderDraft);
                            alert('コピーしました');
                          }}
                          className="mt-4 w-full bg-blue-600 text-white py-2 rounded-xl text-xs font-bold hover:bg-blue-700 transition-colors"
                        >
                          内容をコピーする
                        </button>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Assets Section */}
                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-bold">ロゴ資産データ</h3>
                      <button className="text-sm font-bold text-blue-600 hover:text-blue-700">追加</button>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      {clientDetail.assets.length > 0 ? clientDetail.assets.map((asset) => (
                        <div key={asset.id} className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-white rounded-lg border border-slate-200 flex items-center justify-center font-bold text-[10px] text-slate-400 uppercase">
                              {asset.file_type}
                            </div>
                            <div>
                              <div className="text-sm font-bold uppercase">{asset.file_type} ファイル</div>
                              <div className="text-[10px] text-slate-400">{new Date(asset.uploaded_at).toLocaleDateString()} 追加</div>
                            </div>
                          </div>
                          <a 
                            href={asset.drive_link} 
                            target="_blank" 
                            rel="noopener noreferrer"
                            className="p-2 hover:bg-white rounded-lg transition-colors text-slate-400 hover:text-slate-900"
                          >
                            <ExternalLink className="w-4 h-4" />
                          </a>
                        </div>
                      )) : (
                        <div className="col-span-2 py-10 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                          <p className="text-slate-400 text-sm">ロゴデータがまだ登録されていません</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Products Section */}
                  <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center justify-between mb-6">
                      <h3 className="text-lg font-bold">実施済み研修・商品</h3>
                      <div className="relative group">
                        <button className="flex items-center gap-1 text-sm font-bold text-blue-600 hover:text-blue-700">
                          <Plus className="w-4 h-4" />
                          追加
                        </button>
                        <div className="absolute right-0 top-full mt-2 w-56 bg-white border border-slate-200 rounded-xl shadow-xl opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all z-30 p-2">
                          {availableProducts.filter(p => !clientDetail.products.some(cp => cp.id === p.id)).length > 0 ? (
                            availableProducts.filter(p => !clientDetail.products.some(cp => cp.id === p.id)).map(product => (
                              <button 
                                key={product.id}
                                onClick={() => addProductToClient(product.id)}
                                className="w-full text-left px-3 py-2 text-xs font-medium hover:bg-slate-50 rounded-lg transition-colors"
                              >
                                {product.name}
                              </button>
                            ))
                          ) : (
                            <div className="px-3 py-2 text-xs text-slate-400 italic">追加可能な商品がありません</div>
                          )}
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {clientDetail.products.length > 0 ? clientDetail.products.map((product) => (
                        <div key={product.id} className="flex items-center justify-between p-4 bg-slate-50 rounded-2xl border border-slate-100">
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
                              <BookOpen className="w-4 h-4 text-blue-600" />
                            </div>
                            <span className="text-sm font-bold text-slate-700">{product.name}</span>
                          </div>
                          <button 
                            onClick={() => removeProductFromClient(product.id)}
                            className="p-2 text-slate-300 hover:text-rose-500 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      )) : (
                        <div className="py-8 text-center border-2 border-dashed border-slate-100 rounded-3xl">
                          <p className="text-slate-400 text-sm">実施済みの研修はありません</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Sidebar Details */}
                <div className="space-y-6">
                  {/* Constraints */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <Calendar className="w-4 h-4 text-slate-400" />
                      <h3 className="font-bold">利用制約</h3>
                    </div>
                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">利用期限</label>
                        <div className="text-sm font-semibold">{clientDetail.constraints?.expiry_date || '無期限'}</div>
                      </div>
                      <div>
                        <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">事前申請</label>
                        <div className="flex items-center gap-2">
                          {clientDetail.constraints?.needs_approval ? (
                            <span className="text-xs font-bold text-amber-600 bg-amber-50 px-2 py-1 rounded-md">必要</span>
                          ) : (
                            <span className="text-xs font-bold text-slate-400 bg-slate-50 px-2 py-1 rounded-md">不要</span>
                          )}
                        </div>
                      </div>
                      <div>
                        <label className="text-[10px] uppercase font-bold text-slate-400 block mb-1">特記事項</label>
                        <div className="text-xs text-slate-600 leading-relaxed italic">
                          {clientDetail.constraints?.notes || 'なし'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Agreement */}
                  <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                    <div className="flex items-center gap-2 mb-4">
                      <FileText className="w-4 h-4 text-slate-400" />
                      <h3 className="font-bold">同意書・証憑</h3>
                    </div>
                    {clientDetail.agreement ? (
                      <div className="space-y-3">
                        <div className="text-sm font-semibold">{AGREEMENT_LABELS[clientDetail.agreement.type as keyof typeof AGREEMENT_LABELS]}</div>
                        <a 
                          href={clientDetail.agreement.link_or_proof || '#'} 
                          target="_blank"
                          className="flex items-center gap-2 text-xs text-blue-600 font-bold hover:underline"
                        >
                          証憑リンクを開く
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ) : (
                      <div className="text-xs text-slate-400 italic">未登録</div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </main>

      {/* Add Client Modal */}
      <AnimatePresence>
        {isAddingClient && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsAddingClient(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl p-8"
            >
              <h3 className="text-2xl font-bold mb-6">新規クライアント追加</h3>
              <form className="space-y-4" onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const name = formData.get('name') as string;
                const internal_responsible = formData.get('internal_responsible') as string;
                const interaction_start_date = formData.get('interaction_start_date') as string;
                const last_interaction_date = formData.get('last_interaction_date') as string;
                const interview_status = formData.get('interview_status') as string;
                const contact = formData.get('contact') as string;
                const email = formData.get('email') as string;
                
                await fetch('/api/clients', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ 
                    name, 
                    internal_responsible, 
                    interaction_start_date, 
                    last_interaction_date, 
                    interview_status,
                    contact_person: contact, 
                    email 
                  }),
                });
                
                fetchClients();
                setIsAddingClient(false);
              }}>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">企業名 *</label>
                  <input name="name" required type="text" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">自社担当者</label>
                  <input name="internal_responsible" type="text" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">やり取り開始日</label>
                    <input name="interaction_start_date" type="date" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">最終やり取り日</label>
                    <input name="last_interaction_date" type="date" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">取材ステータス</label>
                  <select name="interview_status" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900">
                    {Object.entries(INTERVIEW_STATUS_LABELS).map(([val, { label }]) => (
                      <option key={val} value={val}>{label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">先方担当者名</label>
                  <input name="contact" type="text" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">メールアドレス</label>
                  <input name="email" type="email" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div className="pt-4 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setIsAddingClient(false)}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-50 transition-colors"
                  >
                    キャンセル
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/20"
                  >
                    追加する
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Edit Client Modal */}
      <AnimatePresence>
        {isEditingClient && clientDetail && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsEditingClient(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative bg-white w-full max-w-md rounded-3xl shadow-2xl p-8 max-h-[90vh] overflow-y-auto"
            >
              <h3 className="text-2xl font-bold mb-6">クライアント情報の編集</h3>
              <form className="space-y-4" onSubmit={async (e) => {
                e.preventDefault();
                const formData = new FormData(e.currentTarget);
                const data = {
                  name: formData.get('name') as string,
                  internal_responsible: formData.get('internal_responsible') as string,
                  interaction_start_date: formData.get('interaction_start_date') as string,
                  last_interaction_date: formData.get('last_interaction_date') as string,
                  contact_person: formData.get('contact') as string,
                  email: formData.get('email') as string,
                };
                await updateClient(clientDetail.id, data);
              }}>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">企業名 *</label>
                  <input name="name" defaultValue={clientDetail.name} required type="text" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">自社担当者</label>
                  <input name="internal_responsible" defaultValue={clientDetail.internal_responsible || ''} type="text" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">やり取り開始日</label>
                    <input name="interaction_start_date" defaultValue={clientDetail.interaction_start_date || ''} type="date" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">最終やり取り日</label>
                    <input name="last_interaction_date" defaultValue={clientDetail.last_interaction_date || ''} type="date" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">先方担当者名</label>
                  <input name="contact" defaultValue={clientDetail.contact_person || ''} type="text" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-400 uppercase mb-1 block">メールアドレス</label>
                  <input name="email" defaultValue={clientDetail.email || ''} type="email" className="w-full bg-slate-50 border-slate-100 rounded-xl focus:ring-slate-900 focus:border-slate-900" />
                </div>
                <div className="pt-4 flex gap-3">
                  <button 
                    type="button"
                    onClick={() => setIsEditingClient(false)}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-400 hover:bg-slate-50 transition-colors"
                  >
                    キャンセル
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-lg shadow-slate-900/20"
                  >
                    保存する
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
