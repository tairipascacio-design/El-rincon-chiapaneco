import React, { useState, useEffect, useRef } from 'react';
import { 
  DollarSign, ShoppingBag, TrendingUp, AlertTriangle, Package, 
  Camera, Upload, Sparkles, MessageSquare, Plus, Trash2, 
  Calendar, CheckCircle, RefreshCw, Send, X, Bot, Shield, ArrowRight,
  Share2, Store, Clock
} from 'lucide-react';
import { Purchase, Sale, Merma, InventoryItem, ChatMessage } from './types';
import { INITIAL_CATEGORIES, INITIAL_PURCHASES, INITIAL_SALES, INITIAL_MERMAS, INITIAL_INVENTORY } from './sampleData';

export default function App() {
  // Navigation tab: 'resumen' | 'compras' | 'ventas' | 'mermas' | 'inventario' | 'patron'
  const [activeTab, setActiveTab] = useState<'resumen' | 'compras' | 'ventas' | 'mermas' | 'inventario' | 'patron'>('resumen');
  
  // State from localStorage or initial
  const [categories, setCategories] = useState<string[]>(() => {
    const saved = localStorage.getItem('rincon_categories');
    return saved ? JSON.parse(saved) : INITIAL_CATEGORIES;
  });

  const [purchases, setPurchases] = useState<Purchase[]>(() => {
    const saved = localStorage.getItem('rincon_purchases');
    return saved ? JSON.parse(saved) : INITIAL_PURCHASES;
  });

  const [sales, setSales] = useState<Sale[]>(() => {
    const saved = localStorage.getItem('rincon_sales');
    return saved ? JSON.parse(saved) : INITIAL_SALES;
  });

  const [mermas, setMermas] = useState<Merma[]>(() => {
    const saved = localStorage.getItem('rincon_mermas');
    return saved ? JSON.parse(saved) : INITIAL_MERMAS;
  });

  const [inventory, setInventory] = useState<InventoryItem[]>(() => {
    const saved = localStorage.getItem('rincon_inventory');
    return saved ? JSON.parse(saved) : INITIAL_INVENTORY;
  });

  // Week selection state
  const [selectedWeekDate, setSelectedWeekDate] = useState<string>(new Date().toISOString().split('T')[0]);

  // Camera Modal state
  const [showCameraModal, setShowCameraModal] = useState<boolean>(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  // New Purchase Form state
  const [newPurchase, setNewPurchase] = useState({
    date: new Date().toISOString().split('T')[0],
    category: INITIAL_CATEGORIES[0],
    detail: '',
    supplier: '',
    total: '',
    ticketImage: ''
  });

  // New Sale Form state
  const [newSale, setNewSale] = useState({
    date: new Date().toISOString().split('T')[0],
    channel: 'Restaurante' as Sale['channel'],
    notes: '',
    amount: ''
  });

  // New Merma Form state
  const [newMerma, setNewMerma] = useState({
    date: new Date().toISOString().split('T')[0],
    category: INITIAL_CATEGORIES[0],
    description: '',
    value: ''
  });

  // New Inventory Item / Category state
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newInvItem, setNewInvItem] = useState({
    name: '',
    category: INITIAL_CATEGORIES[0],
    quantity: '',
    unit: 'kg',
    unitCost: ''
  });

  // Chat with El Patrón AI state
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
    {
      role: 'model',
      text: '¡Oye chico! Bienvenido a El Rincón Chiapaneco. Aquí mandamos nosotros y vamos a poner este negocio a facturar como se debe. ¿Qué necesitas revisar hoy? ¿Compras, ventas, mermas o consejos para el pozole?',
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
    }
  ]);
  const [chatInput, setChatInput] = useState('');
  const [isChatting, setIsChatting] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  // Save to localStorage
  useEffect(() => {
    localStorage.setItem('rincon_categories', JSON.stringify(categories));
    localStorage.setItem('rincon_purchases', JSON.stringify(purchases));
    localStorage.setItem('rincon_sales', JSON.stringify(sales));
    localStorage.setItem('rincon_mermas', JSON.stringify(mermas));
    localStorage.setItem('rincon_inventory', JSON.stringify(inventory));
  }, [categories, purchases, sales, mermas, inventory]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chatMessages]);

  // Calculations
  const totalSales = sales.reduce((acc, s) => acc + Number(s.amount || 0), 0);
  const totalPurchases = purchases.reduce((acc, p) => acc + Number(p.total || 0), 0);
  const totalMermas = mermas.reduce((acc, m) => acc + Number(m.value || 0), 0);
  const netProfit = totalSales - totalPurchases - totalMermas;
  const totalInventoryValue = inventory.reduce((acc, i) => acc + (Number(i.quantity) * Number(i.unitCost)), 0);

  // Camera functions
  const startCamera = async () => {
    setShowCameraModal(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment' } 
      });
      setCameraStream(stream);
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      console.error('Error accessing camera:', err);
      alert('No se pudo abrir la cámara. Asegúrate de dar permisos en tu navegador o sube el archivo directamente.');
      setShowCameraModal(false);
    }
  };

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setShowCameraModal(false);
  };

  const capturePhoto = async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    
    stopCamera();
    
    // Process with AI OCR
    await analyzeTicketImage(dataUrl);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = reader.result as string;
      await analyzeTicketImage(dataUrl);
    };
    reader.readAsDataURL(file);
  };

  const analyzeTicketImage = async (dataUrl: string) => {
    setIsAnalyzing(true);
    setNewPurchase(prev => ({ ...prev, ticketImage: dataUrl }));
    
    try {
      const base64Data = dataUrl.split(',')[1];
      const res = await fetch('/api/analyze-ticket', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: base64Data, mimeType: 'image/jpeg' })
      });
      const data = await res.json();
      if (data && !data.error) {
        setNewPurchase(prev => ({
          ...prev,
          supplier: data.supplier || prev.supplier,
          date: data.date || prev.date,
          category: categories.includes(data.category) ? data.category : prev.category,
          total: data.total ? data.total.toString() : prev.total,
          detail: data.items && data.items.length > 0 
            ? data.items.map((i: any) => `${i.qty} ${i.unit} ${i.name}`).join(', ')
            : prev.detail
        }));
      }
    } catch (err) {
      console.error('OCR error:', err);
    } finally {
      setIsAnalyzing(false);
    }
  };

  // Add handlers
  const handleAddPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPurchase.total || !newPurchase.detail) {
      alert('Por favor ingresa al menos el detalle y el total de la compra.');
      return;
    }
    const item: Purchase = {
      id: 'p_' + Date.now(),
      date: newPurchase.date,
      category: newPurchase.category,
      detail: newPurchase.detail,
      supplier: newPurchase.supplier || 'Proveedor General',
      total: parseFloat(newPurchase.total),
      ticketImage: newPurchase.ticketImage
    };
    setPurchases([item, ...purchases]);
    setNewPurchase({
      date: new Date().toISOString().split('T')[0],
      category: categories[0],
      detail: '',
      supplier: '',
      total: '',
      ticketImage: ''
    });
    alert('¡Compra registrada con éxito, jefe!');
  };

  const handleAddSale = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newSale.amount) {
      alert('Ingresa el monto vendido.');
      return;
    }
    const item: Sale = {
      id: 's_' + Date.now(),
      date: newSale.date,
      channel: newSale.channel,
      notes: newSale.notes || 'Venta del día',
      amount: parseFloat(newSale.amount)
    };
    setSales([item, ...sales]);
    setNewSale({
      date: new Date().toISOString().split('T')[0],
      channel: 'Restaurante',
      notes: '',
      amount: ''
    });
    alert('¡Venta apuntada en la caja!');
  };

  const handleAddMerma = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMerma.value || !newMerma.description) {
      alert('Ingresa la descripción y el valor de la merma.');
      return;
    }
    const item: Merma = {
      id: 'm_' + Date.now(),
      date: newMerma.date,
      category: newMerma.category,
      description: newMerma.description,
      value: parseFloat(newMerma.value)
    };
    setMermas([item, ...mermas]);
    setNewMerma({
      date: new Date().toISOString().split('T')[0],
      category: categories[0],
      description: '',
      value: ''
    });
    alert('¡Merma registrada con control estricto!');
  };

  const handleAddCategory = () => {
    if (!newCategoryName.trim()) return;
    if (categories.includes(newCategoryName.trim())) {
      alert('Esta categoría ya existe.');
      return;
    }
    setCategories([...categories, newCategoryName.trim()]);
    setNewCategoryName('');
  };

  const handleAddInventoryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newInvItem.name || !newInvItem.quantity || !newInvItem.unitCost) {
      alert('Completa los campos del producto.');
      return;
    }
    const item: InventoryItem = {
      id: 'inv_' + Date.now(),
      name: newInvItem.name,
      category: newInvItem.category,
      quantity: parseFloat(newInvItem.quantity),
      unit: newInvItem.unit,
      unitCost: parseFloat(newInvItem.unitCost)
    };
    setInventory([item, ...inventory]);
    setNewInvItem({
      name: '',
      category: categories[0],
      quantity: '',
      unit: 'kg',
      unitCost: ''
    });
    alert('¡Insumo agregado al inventario!');
  };

  // Chat send
  const handleSendChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || isChatting) return;

    const userText = chatInput.trim();
    const timeNow = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const newMsgs: ChatMessage[] = [...chatMessages, { role: 'user', text: userText, timestamp: timeNow }];
    setChatMessages(newMsgs);
    setChatInput('');
    setIsChatting(true);

    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: userText,
          history: newMsgs.slice(0, -1).map(m => ({ role: m.role, text: m.text }))
        })
      });
      const data = await res.json();
      setChatMessages(prev => [
        ...prev,
        {
          role: 'model',
          text: data.reply || '¡Oye chico! El sistema está a tope.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } catch (err) {
      console.error('Chat error:', err);
      setChatMessages(prev => [
        ...prev,
        {
          role: 'model',
          text: '¡Oye chico! Hubo un pequeño problema con la conexión del Patrón, pero aquí seguimos al pie del cañón.',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        }
      ]);
    } finally {
      setIsChatting(false);
    }
  };

  const shareWhatsApp = () => {
    const text = `📊 *REPORTE EL RINCÓN CHIAPANECO* 📊\n🗓 Fecha: ${selectedWeekDate}\n💰 Ventas Totales: $${totalSales.toFixed(2)}\n🛒 Compras: $${totalPurchases.toFixed(2)}\n⚠️ Mermas: $${totalMermas.toFixed(2)}\n💵 *Utilidad Neta: $${netProfit.toFixed(2)}*\n\n"¡Aquí mandamos nosotros y el negocio va viento en popa, chico!" - El Patrón`;
    window.open(`https://api.whatsapp.com/send?text=${encodeURIComponent(text)}`, '_blank');
  };

  return (
    <div className="min-h-screen bg-[#FDFBF7] text-[#2C221E] font-sans pb-24">
      {/* Top Header */}
      <header className="bg-[#8B3A2B] text-white shadow-md sticky top-0 z-40">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-amber-500/30 flex items-center justify-center border border-amber-400">
              <Store className="w-6 h-6 text-amber-300" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-wide">El Rincón Chiapaneco</h1>
              <p className="text-xs text-amber-200">Sistema Inteligente • Mamá Edition</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={() => setActiveTab('patron')}
              className="bg-amber-500 hover:bg-amber-600 text-stone-900 font-semibold px-3 py-1.5 rounded-full text-xs flex items-center gap-1 shadow transition"
            >
              <Bot className="w-4 h-4" />
              <span>El Patrón AI</span>
            </button>
            <button 
              onClick={shareWhatsApp}
              className="bg-emerald-600 hover:bg-emerald-700 text-white p-2 rounded-full shadow transition"
              title="Compartir reporte por WhatsApp"
            >
              <Share2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Week Selector Bar */}
      <div className="bg-[#F4ECE1] border-b border-[#E8DCB9] px-4 py-2.5">
        <div className="max-w-4xl mx-auto flex items-center justify-between text-sm">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#8B3A2B]" />
            <span className="font-semibold text-stone-700">Fecha / Semana de:</span>
          </div>
          <input 
            type="date" 
            value={selectedWeekDate} 
            onChange={(e) => setSelectedWeekDate(e.target.value)}
            className="bg-white border border-stone-300 rounded px-2 py-1 text-sm font-medium text-stone-800 shadow-sm"
          />
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="bg-white border-b border-stone-200 shadow-xs sticky top-[57px] z-30 overflow-x-auto">
        <div className="max-w-4xl mx-auto flex px-2 py-1 gap-1 min-w-max">
          {[
            { id: 'resumen', label: 'Resumen', icon: TrendingUp },
            { id: 'compras', label: 'Compras', icon: ShoppingBag },
            { id: 'ventas', label: 'Ventas', icon: DollarSign },
            { id: 'mermas', label: 'Mermas', icon: AlertTriangle },
            { id: 'inventario', label: 'Inventario', icon: Package },
            { id: 'patron', label: 'El Patrón AI', icon: Bot },
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition ${
                  isActive 
                    ? 'bg-[#8B3A2B] text-white shadow' 
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Container */}
      <main className="max-w-4xl mx-auto px-4 py-6">
        
        {/* --- RESUMEN TAB --- */}
        {activeTab === 'resumen' && (
          <div className="space-y-6">
            <div className="bg-gradient-to-br from-[#8B3A2B] to-[#63271D] text-white rounded-2xl p-6 shadow-xl relative overflow-hidden">
              <div className="absolute right-4 top-4 opacity-10">
                <Store className="w-32 h-32" />
              </div>
              <h2 className="text-xl font-bold mb-1">¡Corte del Rincón Chiapaneco!</h2>
              <p className="text-xs text-amber-200 mb-4">Control financiero inteligente para la jefa del hogar</p>
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/20">
                  <p className="text-xs text-amber-200">Ventas Totales</p>
                  <p className="text-2xl font-black text-white mt-1">${totalSales.toFixed(2)}</p>
                </div>
                <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/20">
                  <p className="text-xs text-amber-200">Compras</p>
                  <p className="text-2xl font-black text-rose-200 mt-1">${totalPurchases.toFixed(2)}</p>
                </div>
                <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/20">
                  <p className="text-xs text-amber-200">Mermas</p>
                  <p className="text-2xl font-black text-orange-200 mt-1">${totalMermas.toFixed(2)}</p>
                </div>
                <div className="bg-white/10 backdrop-blur-md rounded-xl p-3.5 border border-white/20">
                  <p className="text-xs text-amber-200">Utilidad Neta</p>
                  <p className={`text-2xl font-black mt-1 ${netProfit >= 0 ? 'text-emerald-300' : 'text-rose-400'}`}>
                    ${netProfit.toFixed(2)}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="bg-white rounded-2xl p-5 shadow-md border border-stone-200">
                <h3 className="text-base font-bold text-stone-800 mb-3 flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#8B3A2B]" />
                  <span>Últimas Compras Registradas</span>
                </h3>
                {purchases.length === 0 ? (
                  <p className="text-sm text-stone-500 py-4 text-center">Sin compras registradas aún.</p>
                ) : (
                  <div className="space-y-3">
                    {purchases.slice(0, 3).map(p => (
                      <div key={p.id} className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-100">
                        <div>
                          <p className="font-semibold text-sm text-stone-800">{p.detail}</p>
                          <p className="text-xs text-stone-500">{p.supplier} • {p.date}</p>
                        </div>
                        <span className="font-bold text-rose-700 text-sm">-${p.total.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="bg-white rounded-2xl p-5 shadow-md border border-stone-200">
                <h3 className="text-base font-bold text-stone-800 mb-3 flex items-center gap-2">
                  <DollarSign className="w-5 h-5 text-emerald-700" />
                  <span>Ventas Recientes</span>
                </h3>
                {sales.length === 0 ? (
                  <p className="text-sm text-stone-500 py-4 text-center">Sin ventas registradas aún.</p>
                ) : (
                  <div className="space-y-3">
                    {sales.slice(0, 3).map(s => (
                      <div key={s.id} className="flex items-center justify-between p-3 rounded-xl bg-stone-50 border border-stone-100">
                        <div>
                          <p className="font-semibold text-sm text-stone-800">{s.channel}</p>
                          <p className="text-xs text-stone-500">{s.notes} • {s.date}</p>
                        </div>
                        <span className="font-bold text-emerald-700 text-sm">+${s.amount.toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Tony Montana Banner Tip */}
            <div className="bg-amber-50 border border-amber-200 rounded-2xl p-5 flex items-start gap-4 shadow-sm">
              <div className="bg-amber-500 text-stone-900 p-3 rounded-xl font-bold">
                <Bot className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-bold text-stone-900 text-sm">Consejo del Patrón</h4>
                <p className="text-xs text-stone-700 mt-1">
                  "Oye mamá, recuerda que el secreto del éxito en El Rincón Chiapaneco es tener el inventario al día y no perder ni un peso en mermas. ¡Aquí mandamos nosotros y el pozole siempre tiene que estar perfecto, chico!"
                </p>
              </div>
            </div>
          </div>
        )}

        {/* --- COMPRAS TAB --- */}
        {activeTab === 'compras' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h2 className="text-lg font-bold text-stone-900 mb-1 flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#8B3A2B]" />
                <span>Registrar Compra o Insumo con Ticket</span>
              </h2>
              <p className="text-xs text-stone-500 mb-4">Toma una foto al ticket con tu cámara o sube la imagen. La IA extraerá los datos automáticamente para ahorrarte tiempo.</p>

              {/* Camera & Upload Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
                <button
                  type="button"
                  onClick={startCamera}
                  className="bg-[#8B3A2B] hover:bg-[#722F23] text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow transition"
                >
                  <Camera className="w-5 h-5" />
                  <span>Abrir Cámara 📸</span>
                </button>
                <label className="bg-amber-600 hover:bg-amber-700 text-white font-bold py-3 px-4 rounded-xl flex items-center justify-center gap-2 shadow cursor-pointer transition">
                  <Upload className="w-5 h-5" />
                  <span>Subir Foto de Ticket</span>
                  <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                </label>
              </div>

              {isAnalyzing && (
                <div className="bg-amber-50 border border-amber-200 text-amber-800 p-4 rounded-xl flex items-center gap-3 mb-6 animate-pulse">
                  <RefreshCw className="w-5 h-5 animate-spin" />
                  <div>
                    <p className="font-bold text-sm">Analizando ticket con inteligencia artificial...</p>
                    <p className="text-xs">Extrayendo proveedor, fecha, artículos y total.</p>
                  </div>
                </div>
              )}

              {newPurchase.ticketImage && !isAnalyzing && (
                <div className="mb-6 p-3 bg-stone-50 border border-stone-200 rounded-xl flex items-center gap-4">
                  <img src={newPurchase.ticketImage} alt="Ticket" className="w-20 h-20 object-cover rounded-lg border" />
                  <div>
                    <p className="font-bold text-xs text-emerald-700 flex items-center gap-1">
                      <CheckCircle className="w-4 h-4" /> Ticket escaneado con éxito
                    </p>
                    <p className="text-xs text-stone-600 mt-1">Revisa los datos abajo antes de guardar.</p>
                  </div>
                </div>
              )}

              <form onSubmit={handleAddPurchase} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Fecha</label>
                    <input 
                      type="date" 
                      value={newPurchase.date} 
                      onChange={e => setNewPurchase({...newPurchase, date: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Categoría</label>
                    <select 
                      value={newPurchase.category} 
                      onChange={e => setNewPurchase({...newPurchase, category: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    >
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Qué se compró (Detalle)</label>
                    <input 
                      type="text" 
                      placeholder="Ej. 5 kg de tasajo y 10 kg de maíz"
                      value={newPurchase.detail} 
                      onChange={e => setNewPurchase({...newPurchase, detail: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Proveedor / Tienda</label>
                    <input 
                      type="text" 
                      placeholder="Ej. Carnicería Don Chuy"
                      value={newPurchase.supplier} 
                      onChange={e => setNewPurchase({...newPurchase, supplier: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">Total $</label>
                  <input 
                    type="number" 
                    step="0.01" 
                    placeholder="0.00"
                    value={newPurchase.total} 
                    onChange={e => setNewPurchase({...newPurchase, total: e.target.value})}
                    className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm font-bold text-stone-900"
                    required 
                  />
                </div>

                <button 
                  type="submit"
                  className="w-full bg-[#8B3A2B] hover:bg-[#722F23] text-white font-bold py-3 rounded-xl shadow transition"
                >
                  Guardar Compra
                </button>
              </form>
            </div>

            {/* List of Purchases */}
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h3 className="text-base font-bold text-stone-900 mb-4">Historial de Compras</h3>
              {purchases.length === 0 ? (
                <p className="text-sm text-stone-500 text-center py-6">No hay compras registradas.</p>
              ) : (
                <div className="space-y-3">
                  {purchases.map(p => (
                    <div key={p.id} className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="flex items-start gap-3">
                        {p.ticketImage ? (
                          <img src={p.ticketImage} alt="Ticket" className="w-12 h-12 object-cover rounded-lg border" />
                        ) : (
                          <div className="w-12 h-12 bg-stone-200 rounded-lg flex items-center justify-center text-stone-500 font-bold text-xs">
                            Ticket
                          </div>
                        )}
                        <div>
                          <p className="font-bold text-stone-900 text-sm">{p.detail}</p>
                          <p className="text-xs text-stone-500">{p.supplier} • <span className="text-[#8B3A2B] font-semibold">{p.category}</span> • {p.date}</p>
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-4">
                        <span className="font-black text-rose-700 text-base">${p.total.toFixed(2)}</span>
                        <button 
                          onClick={() => setPurchases(purchases.filter(item => item.id !== p.id))}
                          className="text-stone-400 hover:text-rose-600 p-1"
                          title="Eliminar compra"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- VENTAS TAB --- */}
        {activeTab === 'ventas' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h2 className="text-lg font-bold text-stone-900 mb-1 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-emerald-700" />
                <span>Registrar Venta del Día</span>
              </h2>
              <p className="text-xs text-stone-500 mb-4">Lleva el control de ingresos por canal de venta en El Rincón Chiapaneco.</p>

              <form onSubmit={handleAddSale} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Fecha</label>
                    <input 
                      type="date" 
                      value={newSale.date} 
                      onChange={e => setNewSale({...newSale, date: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Canal</label>
                    <select 
                      value={newSale.channel} 
                      onChange={e => setNewSale({...newSale, channel: e.target.value as any})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    >
                      <option value="Restaurante">Restaurante</option>
                      <option value="Para Llevar">Para Llevar</option>
                      <option value="Plataformas (Rappi/Didi)">Plataformas (Rappi/Didi)</option>
                      <option value="Eventos">Eventos</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Notas / Detalle</label>
                    <input 
                      type="text" 
                      placeholder="Ej. 40 medios litros de pozole"
                      value={newSale.notes} 
                      onChange={e => setNewSale({...newSale, notes: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Total Vendido $</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      placeholder="0.00"
                      value={newSale.amount} 
                      onChange={e => setNewSale({...newSale, amount: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm font-bold text-stone-900"
                      required 
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-emerald-700 hover:bg-emerald-800 text-white font-bold py-3 rounded-xl shadow transition"
                >
                  Guardar Venta
                </button>
              </form>
            </div>

            {/* List of Sales */}
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h3 className="text-base font-bold text-stone-900 mb-4">Registro de Ventas</h3>
              {sales.length === 0 ? (
                <p className="text-sm text-stone-500 text-center py-6">No hay ventas registradas.</p>
              ) : (
                <div className="space-y-3">
                  {sales.map(s => (
                    <div key={s.id} className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-stone-900 text-sm">{s.channel}</p>
                        <p className="text-xs text-stone-500">{s.notes} • {s.date}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-black text-emerald-700 text-base">+${s.amount.toFixed(2)}</span>
                        <button 
                          onClick={() => setSales(sales.filter(item => item.id !== s.id))}
                          className="text-stone-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- MERMAS TAB --- */}
        {activeTab === 'mermas' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h2 className="text-lg font-bold text-stone-900 mb-1 flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-orange-600" />
                <span>Registrar Merma / Desperdicio</span>
              </h2>
              <p className="text-xs text-stone-500 mb-4">Controla lo que se perdió o sobró para evitar fugas de dinero en la cocina.</p>

              <form onSubmit={handleAddMerma} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Fecha</label>
                    <input 
                      type="date" 
                      value={newMerma.date} 
                      onChange={e => setNewMerma({...newMerma, date: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Categoría</label>
                    <select 
                      value={newMerma.category} 
                      onChange={e => setNewMerma({...newMerma, category: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    >
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Qué se perdió / sobró</label>
                    <input 
                      type="text" 
                      placeholder="Ej. 2 L de leche caducada o caldo quemado"
                      value={newMerma.description} 
                      onChange={e => setNewMerma({...newMerma, description: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required 
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Valor $</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      placeholder="0.00"
                      value={newMerma.value} 
                      onChange={e => setNewMerma({...newMerma, value: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm font-bold text-stone-900"
                      required 
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-orange-600 hover:bg-orange-700 text-white font-bold py-3 rounded-xl shadow transition"
                >
                  Registrar Merma
                </button>
              </form>
            </div>

            {/* List of Mermas */}
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h3 className="text-base font-bold text-stone-900 mb-4">Historial de Mermas</h3>
              {mermas.length === 0 ? (
                <p className="text-sm text-stone-500 text-center py-6">Sin mermas registradas. ¡Excelente control!</p>
              ) : (
                <div className="space-y-3">
                  {mermas.map(m => (
                    <div key={m.id} className="p-4 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between">
                      <div>
                        <p className="font-bold text-stone-900 text-sm">{m.description}</p>
                        <p className="text-xs text-stone-500"><span className="text-orange-700 font-semibold">{m.category}</span> • {m.date}</p>
                      </div>
                      <div className="flex items-center gap-4">
                        <span className="font-black text-orange-600 text-base">${m.value.toFixed(2)}</span>
                        <button 
                          onClick={() => setMermas(mermas.filter(item => item.id !== m.id))}
                          className="text-stone-400 hover:text-rose-600 p-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* --- INVENTARIO TAB --- */}
        {activeTab === 'inventario' && (
          <div className="space-y-6">
            <div className="bg-white rounded-2xl p-6 shadow-md border border-stone-200">
              <h2 className="text-lg font-bold text-stone-900 mb-1">Inventario por Categoría</h2>
              <p className="text-xs text-stone-500 mb-4">Mercancía invertida total: <span className="font-bold text-stone-800">${totalInventoryValue.toFixed(2)}</span></p>

              {/* Add Category Form */}
              <div className="flex gap-2 mb-6 pb-6 border-b border-stone-200">
                <input 
                  type="text" 
                  placeholder="Nueva categoría (ej. Bebidas)"
                  value={newCategoryName}
                  onChange={e => setNewCategoryName(e.target.value)}
                  className="flex-1 bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                />
                <button 
                  onClick={handleAddCategory}
                  className="bg-[#8B3A2B] hover:bg-[#722F23] text-white font-bold px-4 py-2 rounded-lg text-sm flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-4 h-4" /> Añadir categoría
                </button>
              </div>

              {/* Add Inventory Item Form */}
              <h3 className="text-sm font-bold text-stone-800 mb-3">Añadir producto a inventario</h3>
              <form onSubmit={handleAddInventoryItem} className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Insumo</label>
                    <input 
                      type="text" 
                      placeholder="Ej. Arroz"
                      value={newInvItem.name}
                      onChange={e => setNewInvItem({...newInvItem, name: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Categoría</label>
                    <select 
                      value={newInvItem.category}
                      onChange={e => setNewInvItem({...newInvItem, category: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                    >
                      {categories.map(cat => (
                        <option key={cat} value={cat}>{cat}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Cantidad</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      placeholder="0"
                      value={newInvItem.quantity}
                      onChange={e => setNewInvItem({...newInvItem, quantity: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Unidad</label>
                    <input 
                      type="text" 
                      placeholder="kg, l, pza"
                      value={newInvItem.unit}
                      onChange={e => setNewInvItem({...newInvItem, unit: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-stone-700 mb-1">Costo Unitario $</label>
                    <input 
                      type="number" 
                      step="0.01" 
                      placeholder="0.00"
                      value={newInvItem.unitCost}
                      onChange={e => setNewInvItem({...newInvItem, unitCost: e.target.value})}
                      className="w-full bg-stone-50 border border-stone-300 rounded-lg px-3 py-2 text-sm"
                      required
                    />
                  </div>
                </div>

                <button 
                  type="submit"
                  className="w-full bg-[#8B3A2B] hover:bg-[#722F23] text-white font-bold py-3 rounded-xl shadow transition"
                >
                  Guardar Insumo
                </button>
              </form>
            </div>

            {/* Category Groups */}
            <div className="space-y-4">
              {categories.map(cat => {
                const itemsInCat = inventory.filter(i => i.category === cat);
                const catTotal = itemsInCat.reduce((acc, i) => acc + (i.quantity * i.unitCost), 0);
                return (
                  <div key={cat} className="bg-white rounded-2xl p-5 shadow-md border border-stone-200">
                    <div className="flex items-center justify-between mb-3 border-b border-stone-100 pb-2">
                      <div>
                        <h4 className="font-bold text-stone-900 text-base">{cat}</h4>
                        <p className="text-xs text-stone-500">{itemsInCat.length} insumo(s) registrado(s)</p>
                      </div>
                      <span className="font-black text-stone-800 text-base">${catTotal.toFixed(2)}</span>
                    </div>

                    {itemsInCat.length === 0 ? (
                      <p className="text-xs text-stone-400 py-2 italic">Sin existencias registradas en esta categoría.</p>
                    ) : (
                      <div className="space-y-2">
                        {itemsInCat.map(item => (
                          <div key={item.id} className="flex items-center justify-between bg-stone-50 p-2.5 rounded-xl text-sm">
                            <div>
                              <span className="font-semibold text-stone-800">{item.name}</span>
                              <span className="text-xs text-stone-500 ml-2">({item.quantity} {item.unit} @ ${item.unitCost}/{item.unit})</span>
                            </div>
                            <div className="flex items-center gap-3">
                              <span className="font-bold text-stone-900">${(item.quantity * item.unitCost).toFixed(2)}</span>
                              <button 
                                onClick={() => setInventory(inventory.filter(i => i.id !== item.id))}
                                className="text-stone-400 hover:text-rose-600 p-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* --- EL PATRON AI CHAT TAB --- */}
        {activeTab === 'patron' && (
          <div className="bg-white rounded-2xl shadow-xl border border-stone-200 flex flex-col h-[650px] overflow-hidden">
            {/* Header */}
            <div className="bg-[#8B3A2B] text-white p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-amber-500 flex items-center justify-center font-bold text-stone-950 text-lg shadow">
                  <Bot className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base">Asesor Inteligente "El Patrón"</h3>
                  <p className="text-xs text-amber-200">Consejos de cocina, costos y finanzas con actitud</p>
                </div>
              </div>
              <span className="bg-emerald-600 text-white text-[10px] px-2.5 py-1 rounded-full font-bold uppercase tracking-wider">
                En línea
              </span>
            </div>

            {/* Messages Thread */}
            <div className="flex-1 p-4 overflow-y-auto space-y-4 bg-[#FDFBF7]">
              {chatMessages.map((msg, idx) => (
                <div 
                  key={idx} 
                  className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div className={`max-w-[80%] rounded-2xl px-4 py-3 shadow-xs text-sm ${
                    msg.role === 'user' 
                      ? 'bg-[#8B3A2B] text-white rounded-br-xs' 
                      : 'bg-white text-stone-800 border border-stone-200 rounded-bl-xs'
                  }`}>
                    <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    <p className={`text-[10px] mt-1 text-right ${msg.role === 'user' ? 'text-amber-200' : 'text-stone-400'}`}>
                      {msg.timestamp}
                    </p>
                  </div>
                </div>
              ))}
              {isChatting && (
                <div className="flex justify-start">
                  <div className="bg-white text-stone-500 border border-stone-200 rounded-2xl px-4 py-3 text-sm flex items-center gap-2 animate-pulse">
                    <RefreshCw className="w-4 h-4 animate-spin text-[#8B3A2B]" />
                    <span>El Patrón está pensando una jugada maestra...</span>
                  </div>
                </div>
              )}
              <div ref={chatEndRef} />
            </div>

            {/* Input Bar */}
            <form onSubmit={handleSendChat} className="p-3 bg-white border-t border-stone-200 flex items-center gap-2">
              <input 
                type="text" 
                placeholder="Pregúntale al Patrón sobre costos, platillos o finanzas..."
                value={chatInput}
                onChange={e => setChatInput(e.target.value)}
                className="flex-1 bg-stone-50 border border-stone-300 rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-[#8B3A2B]"
              />
              <button 
                type="submit"
                disabled={isChatting || !chatInput.trim()}
                className="bg-[#8B3A2B] hover:bg-[#722F23] disabled:opacity-50 text-white font-bold p-3 rounded-xl transition flex items-center justify-center shadow"
              >
                <Send className="w-5 h-5" />
              </button>
            </form>
          </div>
        )}

      </main>

      {/* --- CAMERA MODAL --- */}
      {showCameraModal && (
        <div className="fixed inset-0 z-50 bg-black/90 flex flex-col items-center justify-center p-4">
          <div className="w-full max-w-lg bg-stone-900 rounded-2xl overflow-hidden shadow-2xl border border-stone-700 flex flex-col">
            <div className="p-4 bg-stone-800 flex items-center justify-between text-white">
              <h3 className="font-bold text-base flex items-center gap-2">
                <Camera className="w-5 h-5 text-amber-400" />
                <span>Capturar Ticket de Compra</span>
              </h3>
              <button 
                onClick={stopCamera}
                className="text-stone-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="relative bg-black flex-1 flex items-center justify-center overflow-hidden min-h-[350px]">
              <video 
                ref={videoRef} 
                autoPlay 
                playsInline 
                muted 
                className="w-full h-full object-cover max-h-[60vh]"
              />
              <div className="absolute inset-0 border-2 border-dashed border-amber-400/50 m-6 rounded-xl pointer-events-none flex items-center justify-center">
                <span className="bg-black/60 text-amber-300 text-xs px-3 py-1.5 rounded-full font-bold">
                  Alinea el ticket dentro del recuadro
                </span>
              </div>
            </div>

            <div className="p-4 bg-stone-800 flex items-center justify-center gap-4">
              <button
                onClick={stopCamera}
                className="bg-stone-700 hover:bg-stone-600 text-white font-bold px-6 py-3 rounded-xl text-sm transition"
              >
                Cancelar
              </button>
              <button
                onClick={capturePhoto}
                className="bg-amber-500 hover:bg-amber-600 text-stone-950 font-black px-8 py-3 rounded-xl text-base flex items-center gap-2 shadow-lg transition"
              >
                <Camera className="w-5 h-5" />
                <span>¡Tomar Foto y Escanear!</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
